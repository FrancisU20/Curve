import * as path from 'path';
import * as fs from 'fs';
import { execFileSync, spawnSync } from 'child_process';
import * as cdk from 'aws-cdk-lib';
import { Duration, Stack } from 'aws-cdk-lib';
import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigatewayv2 from 'aws-cdk-lib/aws-apigatewayv2';
import * as integrations from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as route53Targets from 'aws-cdk-lib/aws-route53-targets';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3deploy from 'aws-cdk-lib/aws-s3-deployment';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as ssm from 'aws-cdk-lib/aws-ssm';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as cr from 'aws-cdk-lib/custom-resources';

import { Construct } from 'constructs';

import { alarmDescription } from './alarm-notices/alarm-description';
import { AlarmNotifier } from './alarm-notices/alarm-notifier';
import { AlarmText } from './alarm-notices/alarm-text';
import { PlacedStackProps } from './private-network/placed-stack-props';

// ─── Infrastructure constants ──────────────────────────────────────────────────
const projectRoot = path.join(__dirname, '..');
const apiDomainName = 'api.curvexperience.com';
const frontendDomainName = 'curvexperience.com';
const wwwDomainName = 'www.curvexperience.com';
const hostedZoneName = 'curvexperience.com';
const bucketName = 'curvepilates-bucket';
const otpEnabled = 'false';
const apiLogGroupName = '/aws/lambda/CurvePilatesApiFunction';
const emailConfigurationSet = 'my-first-configuration-set';
const alarmEmail = 'aws-client-curve-prod@codelabsecuador.com';
const expirationLogGroupName = '/aws/lambda/CurvePilatesExpirationFunction';
const databaseIdentifierParameter = '/curve/prod/database-identifier';
const expirationAttempts = 3;
const databaseConnectionsLimit = 60;
const serverErrorText: AlarmText = {
  title: 'La API de Curve está fallando',
  happened: 'la API respondió con errores internos y algunos usuarios pueden no poder usar la app.',
  action: 'prueba la app y revisa los registros de la API.',
  urgency: 'crítica',
  logGroupName: apiLogGroupName,
};
const expirationErrorText: AlarmText = {
  title: 'No se están cerrando los planes vencidos',
  happened:
    'falló el proceso que cierra los planes vencidos y las clases terminadas. Mientras siga así, pueden seguir activos en la app.',
  action: 'revisa los registros del proceso. Se vuelve a intentar solo cada 30 minutos.',
  urgency: 'alta',
  logGroupName: expirationLogGroupName,
};
const databaseConnectionsText: AlarmText = {
  title: 'La base de datos se está quedando sin conexiones',
  happened:
    'la base lleva 15 minutos con 60 conexiones o más. Si se llena, la app empezará a fallar.',
  action: 'prueba la app y revisa las conexiones de la base de datos.',
  urgency: 'alta',
  logGroupName: apiLogGroupName,
};
// Account-specific ARNs are loaded from CDK context (cdk.json) to keep them
// out of source control. See cdk.json → context → curve:* keys.

export class CurvePilatesRootStack extends Stack {
  constructor(scope: Construct, id: string, props: PlacedStackProps) {
    super(scope, id, props);

    // Load account-specific ARNs from CDK context — values live in cdk.json
    // CloudFront cert MUST be in us-east-1; API cert in stack region (us-east-2)
    const hostedZoneId            = this.node.tryGetContext('curve:hostedZoneId') as string;
    const cloudFrontCertificateArn = this.node.tryGetContext('curve:cloudFrontCertificateArn') as string;
    const apiCertificateArn       = this.node.tryGetContext('curve:apiCertificateArn') as string;
    const appSecretsArn           = this.node.tryGetContext('curve:appSecretsArn') as string;

    const appSecret = secretsmanager.Secret.fromSecretCompleteArn(
      this,
      'CurvePilatesAppSecret',
      appSecretsArn,
    );

    // ==========================================
    // BACKEND API (Node.js Lambda + API Gateway)
    // ==========================================
    const apiLogGroup = new logs.LogGroup(this, 'CurvePilatesApiFunctionLogGroup', {
      logGroupName: apiLogGroupName,
      retention: logs.RetentionDays.ONE_MONTH,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    const apiFunction = new lambda.Function(this, 'CurvePilatesApiFunction', {
      ...props.placement,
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
              // En CI, node_modules ya fue instalado por "Instalar dependencias backend"
              // (.github/workflows/deploy.yml) — usar bundling local siempre.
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
        // CF dynamic references — resolved by CloudFormation at deploy time, never
        // appear as plaintext in cdk.out or synthesis artifacts.
        DB_HOST:     `{{resolve:secretsmanager:${appSecretsArn}:SecretString:DB_HOST}}`,
        DB_NAME:     `{{resolve:secretsmanager:${appSecretsArn}:SecretString:DB_NAME}}`,
        DB_PASSWORD: `{{resolve:secretsmanager:${appSecretsArn}:SecretString:DB_PASSWORD}}`,
        DB_USER:     `{{resolve:secretsmanager:${appSecretsArn}:SecretString:DB_USER}}`,
        DB_PORT:     `{{resolve:secretsmanager:${appSecretsArn}:SecretString:DB_PORT}}`,
        SECRET_KEY:  `{{resolve:secretsmanager:${appSecretsArn}:SecretString:SECRET_KEY}}`,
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
    // Explícito en vez de confiar en el default embebido en lambda.ts — un
    // cambio de dominio de producción se hace acá, no en código de app.
    apiFunction.addEnvironment(
      'ALLOWED_ORIGINS',
      `https://${frontendDomainName},https://${wwwDomainName}`,
    );

    // ==========================================
    // SNS SMS (sandbox — solicitar producción cuando esté listo)
    // ==========================================

    // SNS direct-to-phone-number SMS requires Resource "*" — there is no topic ARN
    // for direct SMS publish. Region condition limits blast radius if Lambda is compromised.
    apiFunction.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['sns:Publish'],
        resources: ['*'],
        conditions: {
          StringEquals: { 'aws:RequestedRegion': this.region },
        },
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

            // 10 = solo registrar 10% de entregas exitosas — suficiente para
            // diagnosticar fallos sin inflar costos de CloudWatch a escala.
            DeliveryStatusSuccessSamplingRate: '10',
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
            DeliveryStatusSuccessSamplingRate: '10',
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
      logGroupName: expirationLogGroupName,
      retention: logs.RetentionDays.ONE_MONTH,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    const expirationFunction = new lambda.Function(this, 'CurvePilatesExpirationFunction', {
      ...props.placement,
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
        EXPIRATION_SECRET: `{{resolve:secretsmanager:${appSecretsArn}:SecretString}}`,
      },
    });

    // Reuse the same appSecret reference — no need for a separate import
    appSecret.grantRead(expirationFunction);

    // Fire every 30 minutes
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

    const frontendAccessLogsBucket = new s3.Bucket(this, 'CurvePilatesFrontendAccessLogsBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      lifecycleRules: [{ expiration: Duration.days(90) }],
    });

    const frontendBucket = new s3.Bucket(this, 'CurvePilatesFrontendBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      autoDeleteObjects: false,
      serverAccessLogsBucket: frontendAccessLogsBucket,
      serverAccessLogsPrefix: 'frontend-access-logs/',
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
          contentTypeOptions: { override: true },
          frameOptions: {
            frameOption: cloudfront.HeadersFrameOption.SAMEORIGIN,
            override: true,
          },
          referrerPolicy: {
            referrerPolicy: cloudfront.HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN,
            override: true,
          },
          xssProtection: { protection: true, modeBlock: true, override: true },
          contentSecurityPolicy: {
            contentSecurityPolicy: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob: https://curvepilates-bucket.s3.us-east-2.amazonaws.com",
              `connect-src 'self' blob: https://${apiDomainName} https://cognito-idp.us-east-2.amazonaws.com`,
              "font-src 'self' data:",
              "media-src 'self'",
              "frame-ancestors 'none'",
            ].join('; '),
            override: true,
          },
        },
        customHeadersBehavior: {
          customHeaders: [
            // Prevent browsers from caching index.html — critical for SPA updates
            {
              header: 'Cache-Control',
              value: 'no-store, no-cache, must-revalidate',
              override: false,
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

    // dist/ es generado por el job "Frontend: build & package" del pipeline
    // (.github/workflows/deploy.yml) y descargado como artifact antes de cdk deploy.
    const buildFrontendSource = (exclude: string[]) => {
      if (!fs.existsSync(frontendDistPath)) {
        throw new Error(
          `frontend-app/dist no existe. Compila el frontend (npx expo export --platform web) ` +
            `antes de ejecutar cdk deploy — el pipeline de CI siempre lo hace.`,
        );
      }
      return s3deploy.Source.asset(frontendDistPath, { exclude });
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
        // X-Tenant-Id: ver la nota equivalente en curve-pilates-dev-stack.ts.
        allowHeaders: ['Authorization', 'Content-Type', 'X-Tenant-Id'],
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

    // M4: Throttle the default stage — 100 rps sustained, 200 burst
    const cfnDefaultStage = httpApi.defaultStage?.node.defaultChild as apigatewayv2.CfnStage;
    if (cfnDefaultStage) {
      cfnDefaultStage.defaultRouteSettings = {
        throttlingBurstLimit: 200,
        throttlingRateLimit: 100,
      };
    }

    const serverErrorAlarm = new cloudwatch.Alarm(this, 'CurvePilatesApiErrorAlarm', {
      metric: httpApi.metricServerError({
        statistic: cloudwatch.Stats.SUM,
        period: Duration.minutes(5),
      }),
      threshold: 1,
      evaluationPeriods: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
      alarmName: 'CurvePilatesApiErrorAlarm',
      alarmDescription: alarmDescription(serverErrorText),
    });
    const expirationErrorAlarm = new cloudwatch.Alarm(this, 'CurvePilatesExpirationErrorAlarm', {
      metric: expirationFunction.metricErrors({ period: Duration.hours(1) }),
      threshold: expirationAttempts,
      evaluationPeriods: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
      alarmName: 'CurvePilatesExpirationErrorAlarm',
      alarmDescription: alarmDescription(expirationErrorText),
    });
    const databaseIdentifier = ssm.StringParameter.valueForStringParameter(
      this,
      databaseIdentifierParameter,
    );
    const databaseConnectionsAlarm = new cloudwatch.Alarm(
      this,
      'CurvePilatesDatabaseConnectionsAlarm',
      {
        metric: new cloudwatch.Metric({
          namespace: 'AWS/RDS',
          metricName: 'DatabaseConnections',
          dimensionsMap: { DBInstanceIdentifier: databaseIdentifier },
          statistic: cloudwatch.Stats.MAXIMUM,
          period: Duration.minutes(5),
        }),
        threshold: databaseConnectionsLimit,
        evaluationPeriods: 3,
        comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
        treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
        alarmName: 'CurvePilatesDatabaseConnectionsAlarm',
        alarmDescription: alarmDescription(databaseConnectionsText),
      },
    );
    const alarmNotifier = new AlarmNotifier(this, 'CurvePilatesAlarmNotifier', {
      system: 'Curve Pilates',
      environment: 'Producción',
      recipient: alarmEmail,
      senderDomain: hostedZoneName,
      configurationSet: emailConfigurationSet,
      logGroupName: '/aws/lambda/CurvePilatesAlarmNotifierFunction',
    });
    [serverErrorAlarm, expirationErrorAlarm, databaseConnectionsAlarm].forEach((alarm) =>
      alarmNotifier.watch(alarm),
    );
    new cdk.CfnOutput(this, 'CurvePilatesBudgetTopicArn', {
      value: alarmNotifier.receiveBudgets().topicArn,
      description: 'Topic that receives the AWS Budgets notifications',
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
