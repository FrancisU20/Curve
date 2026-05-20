import * as path from 'path';
import * as fs from 'fs';
import { execFileSync, spawnSync } from 'child_process';
import * as cdk from 'aws-cdk-lib';
import { Duration, Stack, StackProps } from 'aws-cdk-lib';
import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigatewayv2 from 'aws-cdk-lib/aws-apigatewayv2';
import * as integrations from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as route53Targets from 'aws-cdk-lib/aws-route53-targets';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3deploy from 'aws-cdk-lib/aws-s3-deployment';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as cr from 'aws-cdk-lib/custom-resources';

import { Construct } from 'constructs';

// ─── Infrastructure constants ──────────────────────────────────────────────────
const projectRoot = path.join(__dirname, '..');
const apiDomainName = 'api.curvexperience.com';
const frontendDomainName = 'curvexperience.com';
const wwwDomainName = 'www.curvexperience.com';
const hostedZoneId = 'Z05548489G2F9DSWW4MS';
const hostedZoneName = 'curvexperience.com';
// CloudFront certificate MUST be in us-east-1 (global requirement).
// The cert must cover BOTH curvexperience.com AND www.curvexperience.com.
// Update this ARN after adding www as a SAN in ACM.
const cloudFrontCertificateArn =
  'arn:aws:acm:us-east-1:588738589669:certificate/4b619f65-22d9-4c6b-a393-8a4ab1531014';
// API Gateway certificate in the stack region (us-east-2)
const apiCertificateArn =
  'arn:aws:acm:us-east-2:588738589669:certificate/d66a4789-8d13-4f9b-a152-2308a82e4e8a';
const appSecretsArn =
  'arn:aws:secretsmanager:us-east-2:588738589669:secret:curve-api-prod-secrets-kXkXHs';
const bucketName = 'curvepilates-bucket';
const otpEnabled = 'false';

export class CurvePilatesRootStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const appSecret = secretsmanager.Secret.fromSecretCompleteArn(
      this,
      'CurvePilatesAppSecret',
      appSecretsArn,
    );

    // ==========================================
    // BACKEND API (Node.js Lambda + API Gateway)
    // ==========================================
    const apiLogGroup = new logs.LogGroup(this, 'CurvePilatesApiFunctionLogGroup', {
      logGroupName: '/aws/lambda/CurvePilatesApiFunction',
      retention: logs.RetentionDays.ONE_MONTH,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    const apiFunction = new lambda.Function(this, 'CurvePilatesApiFunction', {
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.X86_64,
      handler: 'dist/lambda.handler',
      memorySize: 1024,
      timeout: Duration.seconds(30),
      logGroup: apiLogGroup,
      code: lambda.Code.fromAsset(path.join(projectRoot, 'backend-api'), {
        bundling: {
          local: {
            tryBundle(outputDir: string) {
              // En CI el build ya fue compilado en el paso anterior — usar bundling local siempre.
              // Localmente con Docker disponible, usar Docker para builds reproducibles.
              const isCI = process.env.CI === 'true';
              const hasDocker = !isCI &&
                spawnSync('docker', ['--version'], { stdio: 'ignore' }).status === 0;
              if (hasDocker) return false;

              execFileSync('npm', ['run', 'build'], {
                cwd: path.join(projectRoot, 'backend-api'),
                stdio: 'inherit',
              });
              fs.cpSync(
                path.join(projectRoot, 'backend-api', 'dist'),
                path.join(outputDir, 'dist'),
                { recursive: true },
              );
              for (const item of ['package.json', 'package-lock.json']) {
                fs.copyFileSync(
                  path.join(projectRoot, 'backend-api', item),
                  path.join(outputDir, item),
                );
              }
              execFileSync('npm', ['ci', '--omit=dev'], {
                cwd: outputDir,
                stdio: 'inherit',
              });
              return true;
            },
          },
          image: lambda.Runtime.NODEJS_22_X.bundlingImage,
          command: [
            'bash', '-c',
            [
              'npm ci',
              'npm run build',
              'npm prune --omit=dev',
              'cp -R dist package.json package-lock.json node_modules /asset-output',
            ].join(' && '),
          ],
        },
      }),
      environment: {
        AWS_BUCKET_NAME: bucketName,
        // Secrets are resolved by CloudFormation via dynamic references at deploy time.
        // Values are encrypted at rest in Lambda's env store.
        DB_HOST: cdk.SecretValue.secretsManager(appSecretsArn, { jsonField: 'DB_HOST' }).unsafeUnwrap(),
        DB_NAME: cdk.SecretValue.secretsManager(appSecretsArn, { jsonField: 'DB_NAME' }).unsafeUnwrap(),
        DB_PASSWORD: cdk.SecretValue.secretsManager(appSecretsArn, { jsonField: 'DB_PASSWORD' }).unsafeUnwrap(),
        DB_USER: cdk.SecretValue.secretsManager(appSecretsArn, { jsonField: 'DB_USER' }).unsafeUnwrap(),
        DB_PORT: cdk.SecretValue.secretsManager(appSecretsArn, { jsonField: 'DB_PORT' }).unsafeUnwrap(),
        SECRET_KEY: cdk.SecretValue.secretsManager(appSecretsArn, { jsonField: 'SECRET_KEY' }).unsafeUnwrap(),
        OTP_ENABLED: otpEnabled,
        NODE_OPTIONS: '--enable-source-maps',
      },
    });

    appSecret.grantRead(apiFunction);

    const mediaBucket = s3.Bucket.fromBucketName(this, 'CurvePilatesBucket', bucketName);
    apiFunction.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['s3:GetObject', 's3:PutObject', 's3:PutObjectAcl'],
        resources: [`${mediaBucket.bucketArn}/*`],
      }),
    );

    // ==========================================
    // COGNITO USER POOL
    // ==========================================
    const otpEmailHtml = `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>*{margin:0;padding:0;box-sizing:border-box}body{background:#F7F7F1;font-family:Georgia,serif;padding:20px}.wrap{max-width:520px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden}.head{background:#3D2B1F;padding:28px 32px;text-align:center}.logo-circle{width:110px;height:110px;border-radius:50%;background:url('https://curvepilates-bucket.s3.us-east-2.amazonaws.com/app-assets/logo/logo-alternative.jpg') center/cover no-repeat;margin:0 auto;border:4px solid rgba(255,255,255,0.15);}.body{padding:36px}.body h1{color:#3D2B1F;font-size:22px;margin-bottom:14px;font-weight:bold}.body p{color:#555;font-size:15px;line-height:1.65;margin-bottom:14px}.code-box{background:#F7F7F1;border-radius:12px;padding:24px;text-align:center;margin:24px 0;border:2px dashed #C4A882}.code{font-size:42px;font-weight:bold;color:#3D2B1F;letter-spacing:12px;font-family:monospace}.note{font-size:13px;color:#999;margin-top:8px}.foot{background:#F7F7F1;padding:16px 32px;text-align:center;font-size:12px;color:#aaa;border-top:1px solid #EDE8DF}</style></head><body><div class="wrap"><div class="head"><div class="logo-circle"></div></div><div class="body"><h1>Confirma tu correo electrónico</h1><p>Ingresa el siguiente código en la app de <strong>Curve Pilates</strong> para verificar tu cuenta:</p><div class="code-box"><div class="code">{####}</div><p class="note">Este código expira en 24 horas</p></div><p style="font-size:13px;color:#aaa">Si no creaste una cuenta en Curve Pilates, puedes ignorar este mensaje.</p></div><div class="foot"><p>© 2026 Curve Pilates &nbsp;·&nbsp; <a href="https://curvexperience.com" style="color:#C4A882;text-decoration:none">curvexperience.com</a></p></div></div></body></html>`;

    const userPool = new cognito.UserPool(this, 'CurvePilatesUserPool', {
      userPoolName: 'curve-pilates-users',
      selfSignUpEnabled: true,
      signInAliases: { email: true },
      autoVerify: { email: true },
      standardAttributes: {
        email: { required: true, mutable: true },
      },
      customAttributes: {
        role: new cognito.StringAttribute({ mutable: true }),
        dniNumber: new cognito.StringAttribute({ mutable: true }),
      },
      passwordPolicy: {
        minLength: 8,
        requireUppercase: true,
        requireLowercase: true,
        requireDigits: true,
        requireSymbols: true,
      },
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      email: cognito.UserPoolEmail.withCognito(),
      userVerification: {
        emailSubject: 'Tu código de verificación — Curve Pilates',
        emailBody: otpEmailHtml,
        emailStyle: cognito.VerificationEmailStyle.CODE,
      },
      userInvitation: {
        emailSubject: 'Bienvenida a Curve Pilates — Crea tu contraseña',
        emailBody: `Hola {username}, tu cuenta ha sido creada en Curve Pilates. Tu contraseña temporal es: <strong>{####}</strong>. Inicia sesión y cámbiala.`,
      },
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    const userPoolClient = new cognito.UserPoolClient(this, 'CurvePilatesUserPoolClient', {
      userPool,
      userPoolClientName: 'curve-pilates-backend',
      generateSecret: false,
      authFlows: {
        adminUserPassword: true,
        userSrp: false,
        userPassword: false,
        custom: false,
      },
      preventUserExistenceErrors: true,
      accessTokenValidity: Duration.hours(8),
      idTokenValidity: Duration.hours(8),
      refreshTokenValidity: Duration.days(30),
    });

    apiFunction.addToRolePolicy(
      new iam.PolicyStatement({
        actions: [
          'cognito-idp:AdminCreateUser',
          'cognito-idp:AdminConfirmSignUp',
          'cognito-idp:AdminSetUserPassword',
          'cognito-idp:AdminInitiateAuth',
          'cognito-idp:AdminRespondToAuthChallenge',
          'cognito-idp:AdminGetUser',
          'cognito-idp:AdminUpdateUserAttributes',
          'cognito-idp:AdminDeleteUser',
          'cognito-idp:SignUp',
          'cognito-idp:ConfirmSignUp',
          'cognito-idp:ForgotPassword',
          'cognito-idp:ConfirmForgotPassword',
          'cognito-idp:ResendConfirmationCode',
        ],
        resources: [userPool.userPoolArn],
      }),
    );

    apiFunction.addEnvironment('COGNITO_USER_POOL_ID', userPool.userPoolId);
    apiFunction.addEnvironment('COGNITO_CLIENT_ID', userPoolClient.userPoolClientId);

    // ==========================================
    // SNS SMS (sandbox — solicitar producción cuando esté listo)
    // ==========================================

    // Permite a la Lambda publicar SMS directamente con Amazon SNS.
    // Para SMS directo a número telefónico, SNS requiere Resource "*".
    apiFunction.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['sns:Publish'],
        resources: ['*'],
      }),
    );

    // Role que Amazon SNS usará para escribir logs de entrega SMS en CloudWatch Logs.
    // Esto permite ver si el SMS fue entregado, falló, fue rechazado por carrier,
    // tuvo timeout, número inválido, sandbox, opt-out, etc.
    const snsSmsDeliveryStatusRole = new iam.Role(this, 'CurvePilatesSnsSmsDeliveryStatusRole', {
      assumedBy: new iam.ServicePrincipal('sns.amazonaws.com'),
      description: 'Allows Amazon SNS SMS to write delivery status logs to CloudWatch Logs',
    });

    snsSmsDeliveryStatusRole.addToPolicy(
      new iam.PolicyStatement({
        actions: [
          'logs:CreateLogGroup',
          'logs:CreateLogStream',
          'logs:PutLogEvents',
          'logs:PutMetricFilter',
          'logs:PutRetentionPolicy',
        ],
        resources: ['*'],
      }),
    );

    // Configuración regional de SNS SMS.
    // DefaultSMSType Transactional prioriza mensajes críticos como OTP,
    // verificación de cuenta, recuperación de contraseña o confirmaciones importantes.
    // DeliveryStatusIAMRole habilita logs de entrega SMS en CloudWatch.
    new cr.AwsCustomResource(this, 'CurvePilatesSnsSmsAttributes', {
      onCreate: {
        service: 'SNS',
        action: 'setSMSAttributes',
        parameters: {
          attributes: {
            DefaultSMSType: 'Transactional',
            DeliveryStatusIAMRole: snsSmsDeliveryStatusRole.roleArn,

            // 100 registra también entregas exitosas.
            // Cuando ya esté estable en producción, puedes bajarlo a "0" o "10"
            // si solo quieres registrar fallos o reducir logs.
            DeliveryStatusSuccessSamplingRate: '100',
          },
        },
        physicalResourceId: cr.PhysicalResourceId.of('CurvePilatesSnsSmsAttributes'),
      },
      onUpdate: {
        service: 'SNS',
        action: 'setSMSAttributes',
        parameters: {
          attributes: {
            DefaultSMSType: 'Transactional',
            DeliveryStatusIAMRole: snsSmsDeliveryStatusRole.roleArn,
            DeliveryStatusSuccessSamplingRate: '100',
          },
        },
        physicalResourceId: cr.PhysicalResourceId.of('CurvePilatesSnsSmsAttributes'),
      },
      policy: cr.AwsCustomResourcePolicy.fromStatements([
        new iam.PolicyStatement({
          actions: ['sns:SetSMSAttributes'],
          resources: ['*'],
        }),
        new iam.PolicyStatement({
          actions: ['iam:PassRole'],
          resources: [snsSmsDeliveryStatusRole.roleArn],
        }),
      ]),
    });

    // ==========================================
    // EXPIRATION LAMBDA (Python)
    // ==========================================
    const expirationLogGroup = new logs.LogGroup(this, 'CurvePilatesExpirationFunctionLogGroup', {
      logGroupName: '/aws/lambda/CurvePilatesExpirationFunction',
      retention: logs.RetentionDays.ONE_MONTH,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    const expirationFunction = new lambda.Function(this, 'CurvePilatesExpirationFunction', {
      runtime: lambda.Runtime.PYTHON_3_11,
      architecture: lambda.Architecture.X86_64,
      handler: 'lambda_function.lambda_handler',
      timeout: Duration.seconds(30),
      memorySize: 256,
      logGroup: expirationLogGroup,
      code: lambda.Code.fromAsset(path.join(projectRoot, 'expiration-processor'), {
        bundling: {
          local: {
            tryBundle(outputDir: string) {
              const hasPython =
                spawnSync('python3', ['--version'], { stdio: 'ignore' }).status === 0;
              if (!hasPython) return false;

              execFileSync('pip3', ['install', '-r', 'requirements.txt', '-t', outputDir], {
                cwd: path.join(projectRoot, 'expiration-processor'),
                stdio: 'inherit',
              });
              fs.copyFileSync(
                path.join(projectRoot, 'expiration-processor', 'lambda_function.py'),
                path.join(outputDir, 'lambda_function.py'),
              );
              return true;
            },
          },
          image: lambda.Runtime.PYTHON_3_11.bundlingImage,
          command: [
            'bash', '-lc',
            [
              'pip install -r requirements.txt -t /asset-output',
              'cp lambda_function.py /asset-output',
            ].join(' && '),
          ],
        },
      }),
      environment: {
        EXPIRATION_SECRET: cdk.SecretValue.secretsManager(appSecretsArn).unsafeUnwrap(),
      },
    });

    // Reuse the same appSecret reference — no need for a separate import
    appSecret.grantRead(expirationFunction);

    // Fire every 5 minutes → rate(5 minutes)
    new events.Rule(this, 'CurvePilatesExpirationScheduleRule', {
      schedule: events.Schedule.rate(Duration.minutes(30)),
      description: 'Scheduled expiration processor for plans and classes',
    }).addTarget(new targets.LambdaFunction(expirationFunction));

    // ==========================================
    // FRONTEND (Expo React Native Web + S3 + CloudFront)
    // ==========================================
    const certificate = acm.Certificate.fromCertificateArn(
      this,
      'CurveExperienceCloudFrontCertificate',
      cloudFrontCertificateArn,
    );
    const apiCertificate = acm.Certificate.fromCertificateArn(
      this,
      'CurveExperienceApiCertificate',
      apiCertificateArn,
    );
    const hostedZone = route53.HostedZone.fromHostedZoneAttributes(
      this,
      'CurveExperienceHostedZone',
      { hostedZoneId, zoneName: hostedZoneName },
    );

    const frontendBucket = new s3.Bucket(this, 'CurvePilatesFrontendBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      autoDeleteObjects: false,
    });

    const frontendOAI = new cloudfront.OriginAccessIdentity(this, 'CurvePilatesFrontendOAI');
    frontendBucket.addToResourcePolicy(
      new iam.PolicyStatement({
        actions: ['s3:GetObject'],
        principals: [
          new iam.CanonicalUserPrincipal(
            frontendOAI.cloudFrontOriginAccessIdentityS3CanonicalUserId,
          ),
        ],
        resources: [`${frontendBucket.bucketArn}/*`],
      }),
    );

    // ── Security + cache response-header policies ────────────────────────────
    const securityHeadersPolicy = new cloudfront.ResponseHeadersPolicy(
      this,
      'CurvePilatesSecurityHeadersPolicy',
      {
        responseHeadersPolicyName: 'CurvePilatesSecurityHeaders',
        securityHeadersBehavior: {
          strictTransportSecurity: {
            accessControlMaxAge: Duration.seconds(31536000),
            includeSubdomains: true,
            preload: true,
            override: true,
          },
          contentTypeOptions: { override: true },      // X-Content-Type-Options: nosniff
          frameOptions: {
            frameOption: cloudfront.HeadersFrameOption.SAMEORIGIN,
            override: true,
          },
          referrerPolicy: {
            referrerPolicy: cloudfront.HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN,
            override: true,
          },
          xssProtection: { protection: true, modeBlock: true, override: true },
        },
        customHeadersBehavior: {
          customHeaders: [
            // Prevent browsers from caching index.html — critical for SPA updates
            {
              header: 'Cache-Control',
              value: 'no-store, no-cache, must-revalidate',
              override: false, // Let S3 object metadata override if present
            },
          ],
        },
      },
    );

    // Cache policy for content-hashed static assets (_expo/* bundles)
    // These filenames contain their own hash so they can be cached indefinitely.
    const immutableCachePolicy = new cloudfront.CachePolicy(
      this,
      'CurvePilatesImmutableCachePolicy',
      {
        cachePolicyName: 'CurvePilatesImmutableAssets',
        comment: 'Long-lived cache for content-hashed Expo bundles',
        defaultTtl: Duration.days(365),
        maxTtl: Duration.days(365),
        minTtl: Duration.seconds(0),
        enableAcceptEncodingGzip: true,
        enableAcceptEncodingBrotli: true,
        queryStringBehavior: cloudfront.CacheQueryStringBehavior.none(),
        cookieBehavior: cloudfront.CacheCookieBehavior.none(),
        headerBehavior: cloudfront.CacheHeaderBehavior.none(),
      },
    );

    const s3Origin = origins.S3BucketOrigin.withOriginAccessIdentity(frontendBucket, {
      originAccessIdentity: frontendOAI,
    });

    const frontendDistribution = new cloudfront.Distribution(
      this,
      'CurvePilatesFrontendDistribution',
      {
        // Default behavior: HTML routes — never cached so browsers always get the
        // latest index.html (contains the SW-deregistration script).
        defaultBehavior: {
          origin: s3Origin,
          viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
          cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED,
          responseHeadersPolicy: securityHeadersPolicy,
        },
        // SPA fallback: any unknown path returns index.html so Expo Router handles routing
        defaultRootObject: 'index.html',
        errorResponses: [
          {
            httpStatus: 403,
            responseHttpStatus: 200,
            responsePagePath: '/index.html',
            ttl: Duration.seconds(0),
          },
          {
            httpStatus: 404,
            responseHttpStatus: 200,
            responsePagePath: '/index.html',
            ttl: Duration.seconds(0),
          },
        ],
        priceClass: cloudfront.PriceClass.PRICE_CLASS_100,
        domainNames: [frontendDomainName, wwwDomainName],
        certificate,
      },
    );

    // Content-hashed Expo JS bundles — safe to cache at the edge for a full year
    frontendDistribution.addBehavior('/_expo/*', s3Origin, {
      viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
      cachePolicy: immutableCachePolicy,
      responseHeadersPolicy: securityHeadersPolicy,
    });

    // Static assets (images, fonts bundled by Expo)
    frontendDistribution.addBehavior('/assets/*', s3Origin, {
      viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
      cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
      responseHeadersPolicy: securityHeadersPolicy,
    });

    // ── Frontend deployment ───────────────────────────────────────────────────
    const frontendDistPath = path.join(projectRoot, 'frontend-app', 'dist');

    const buildFrontendSource = (exclude: string[]) => {
      if (fs.existsSync(frontendDistPath)) {
        return s3deploy.Source.asset(frontendDistPath, { exclude });
      }
      // Fallback: build on the fly (used when dist/ hasn't been committed)
      return s3deploy.Source.asset(path.join(projectRoot, 'frontend-app'), {
        exclude,
        bundling: {
          local: {
            tryBundle(outputDir: string) {
              const hasNode =
                spawnSync('node', ['--version'], { stdio: 'ignore' }).status === 0;
              if (!hasNode) return false;

              const appPath = path.join(projectRoot, 'frontend-app');
              execFileSync('npm', ['ci'], { cwd: appPath, stdio: 'inherit' });
              execFileSync('npx', ['expo', 'export', '--platform', 'web'], {
                cwd: appPath,
                stdio: 'inherit',
                env: { ...process.env, EXPO_PUBLIC_OTP_ENABLED: otpEnabled },
              });
              fs.cpSync(path.join(appPath, 'dist'), outputDir, { recursive: true });
              return true;
            },
          },
          image: lambda.Runtime.NODEJS_22_X.bundlingImage,
        },
      });
    };

    // Deployment 1: content-hashed assets → long-lived cache headers on S3 objects.
    // prune:false — HTML deployment is responsible for the CloudFront invalidation.
    new s3deploy.BucketDeployment(this, 'CurvePilatesStaticAssetsDeployment', {
      sources: [buildFrontendSource(['index.html', 'metadata.json'])],
      destinationBucket: frontendBucket,
      cacheControl: [
        s3deploy.CacheControl.maxAge(Duration.days(365)),
        s3deploy.CacheControl.setPublic(),
        s3deploy.CacheControl.immutable(),
      ],
      prune: false,
      memoryLimit: 1024,
    });

    // Deployment 2: HTML + root files → no-store so browsers never cache them.
    // Triggers the CloudFront invalidation after upload.
    new s3deploy.BucketDeployment(this, 'CurvePilatesHtmlDeployment', {
      sources: [buildFrontendSource(['_expo/**', 'assets/**'])],
      destinationBucket: frontendBucket,
      cacheControl: [
        s3deploy.CacheControl.noStore(),
        s3deploy.CacheControl.noCache(),
        s3deploy.CacheControl.mustRevalidate(),
      ],
      distribution: frontendDistribution,
      distributionPaths: ['/*'],
      prune: false,
      memoryLimit: 512,
      waitForDistributionInvalidation: true,
    });

    // ── DNS records ───────────────────────────────────────────────────────────
    const cfAlias = new route53Targets.CloudFrontTarget(frontendDistribution);

    // Apex: curvexperience.com → CloudFront
    new route53.ARecord(this, 'CurvePilatesFrontendAliasRecord', {
      zone: hostedZone,
      recordName: '',
      target: route53.RecordTarget.fromAlias(cfAlias),
    });
    new route53.AaaaRecord(this, 'CurvePilatesFrontendAaaaRecord', {
      zone: hostedZone,
      recordName: '',
      target: route53.RecordTarget.fromAlias(cfAlias),
    });

    // www: www.curvexperience.com → same CloudFront distribution
    new route53.ARecord(this, 'CurvePilatesWwwAliasRecord', {
      zone: hostedZone,
      recordName: 'www',
      target: route53.RecordTarget.fromAlias(cfAlias),
    });
    new route53.AaaaRecord(this, 'CurvePilatesWwwAaaaRecord', {
      zone: hostedZone,
      recordName: 'www',
      target: route53.RecordTarget.fromAlias(cfAlias),
    });

    // ==========================================
    // API GATEWAY
    // ==========================================
    const apiDomain = new apigatewayv2.DomainName(this, 'CurvePilatesApiDomain', {
      domainName: apiDomainName,
      certificate: apiCertificate,
    });

    const httpApi = new apigatewayv2.HttpApi(this, 'CurvePilatesHttpApi', {
      apiName: 'curve-pilates-api',
      defaultDomainMapping: {
        domainName: apiDomain,
      },
      defaultIntegration: new integrations.HttpLambdaIntegration(
        'CurvePilatesLambdaIntegration',
        apiFunction,
      ),
      corsPreflight: {
        allowOrigins: [
          `https://${frontendDomainName}`,
          `https://${wwwDomainName}`,
          'http://localhost:8081',
          'http://localhost:19006',
        ],
        allowMethods: [apigatewayv2.CorsHttpMethod.ANY],
        allowHeaders: ['Authorization', 'Content-Type'],
        maxAge: Duration.hours(12),
      },
    });

    new route53.ARecord(this, 'CurvePilatesApiAliasRecord', {
      zone: hostedZone,
      recordName: 'api',
      target: route53.RecordTarget.fromAlias(
        new route53Targets.ApiGatewayv2DomainProperties(
          apiDomain.regionalDomainName,
          apiDomain.regionalHostedZoneId,
        ),
      ),
    });

    // ==========================================
    // OUTPUTS
    // ==========================================
    new cdk.CfnOutput(this, 'CurvePilatesUserPoolId', {
      value: userPool.userPoolId,
      description: 'Cognito User Pool ID',
    });
    new cdk.CfnOutput(this, 'CurvePilatesUserPoolClientId', {
      value: userPoolClient.userPoolClientId,
      description: 'Cognito App Client ID (no secret)',
    });
    new cdk.CfnOutput(this, 'CurvePilatesFrontendUrl', {
      value: `https://${frontendDomainName}/`,
    });
    new cdk.CfnOutput(this, 'CurvePilatesCustomApiUrl', {
      value: `https://${apiDomainName}/`,
    });
    new cdk.CfnOutput(this, 'CurvePilatesHttpApiEndpoint', {
      value: httpApi.apiEndpoint,
    });
  }
}
