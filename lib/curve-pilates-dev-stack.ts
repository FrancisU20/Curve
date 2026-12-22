import * as path from 'path';
import * as fs from 'fs';
import { execFileSync, spawnSync } from 'child_process';
import * as cdk from 'aws-cdk-lib';
import { Duration, Stack } from 'aws-cdk-lib';
import * as apigatewayv2 from 'aws-cdk-lib/aws-apigatewayv2';
import * as integrations from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3deploy from 'aws-cdk-lib/aws-s3-deployment';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';

import { Construct } from 'constructs';

import { CurvePilatesDevStackProps } from './curve-pilates-dev-stack-props';

const projectRoot = path.join(__dirname, '..');
// Media bucket is shared with prod — uploads are namespaced by the app.
const bucketName = 'curvepilates-bucket';
const otpEnabled  = 'false';

export class CurvePilatesDevStack extends Stack {
  constructor(scope: Construct, id: string, props: CurvePilatesDevStackProps) {
    super(scope, id, props);

    // Dev secrets ARN lives in cdk.json — different from prod.
    // Must contain: DB_HOST, DB_NAME, DB_PASSWORD, DB_USER, DB_PORT, SECRET_KEY.
    const appSecretsArn = this.node.tryGetContext('curve:dev:appSecretsArn') as string;
    if (!appSecretsArn) {
      throw new Error(
        'Missing CDK context: curve:dev:appSecretsArn — ' +
        'create the dev secret in Secrets Manager and add its ARN to cdk.json',
      );
    }

    const appSecret = secretsmanager.Secret.fromSecretCompleteArn(
      this, 'DevAppSecret', appSecretsArn,
    );

    // ==========================================
    // API LAMBDA (dev)
    // ==========================================
    const apiLogGroup = new logs.LogGroup(this, 'DevApiLogGroup', {
      logGroupName: '/aws/lambda/CurvePilatesDevApiFunction',
      retention: logs.RetentionDays.ONE_WEEK,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    const apiFunction = new lambda.Function(this, 'DevApiFunction', {
      functionName: 'CurvePilatesDevApiFunction',
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.X86_64,
      handler: 'dist/lambda.handler',
      memorySize: 1024,
      timeout: Duration.seconds(30),
      logGroup: apiLogGroup,
      ...props.placement,
      code: lambda.Code.fromAsset(path.join(projectRoot, 'backend-api'), {
        bundling: {
          local: {
            tryBundle(outputDir: string) {
              // In CI the build step already ran — copy pre-built dist.
              // Locally without Docker: build on the fly.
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
              execFileSync('npm', ['ci', '--omit=dev'], { cwd: outputDir, stdio: 'inherit' });
              return true;
            },
          },
          image: lambda.Runtime.NODEJS_22_X.bundlingImage,
          command: [
            'bash', '-c',
            'npm ci && npm run build && npm prune --omit=dev && ' +
            'cp -R dist package.json package-lock.json node_modules /asset-output',
          ],
        },
      }),
      environment: {
        NODE_ENV:        'development',
        AWS_BUCKET_NAME: bucketName,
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

    const mediaBucket = s3.Bucket.fromBucketName(this, 'DevMediaBucket', bucketName);
    apiFunction.addToRolePolicy(new iam.PolicyStatement({
      actions: ['s3:GetObject', 's3:PutObject', 's3:PutObjectAcl'],
      resources: [`${mediaBucket.bucketArn}/*`],
    }));

    // ==========================================
    // COGNITO (dev — pool separado de prod)
    // ==========================================
    const userPool = new cognito.UserPool(this, 'DevUserPool', {
      userPoolName: 'curve-pilates-dev-users',
      selfSignUpEnabled: true,
      signInAliases: { email: true },
      autoVerify: { email: true },
      standardAttributes: { email: { required: true, mutable: true } },
      customAttributes: {
        role:      new cognito.StringAttribute({ mutable: true }),
        dniNumber: new cognito.StringAttribute({ mutable: true }),
      },
      passwordPolicy: {
        minLength: 8,
        requireUppercase: true, requireLowercase: true,
        requireDigits: true,    requireSymbols: true,
      },
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    const userPoolClient = new cognito.UserPoolClient(this, 'DevUserPoolClient', {
      userPool,
      userPoolClientName: 'curve-pilates-dev-backend',
      generateSecret: false,
      authFlows: { adminUserPassword: true, userSrp: false, userPassword: false, custom: false },
      preventUserExistenceErrors: true,
      accessTokenValidity: Duration.hours(8),
      idTokenValidity: Duration.hours(8),
      refreshTokenValidity: Duration.days(30),
    });

    apiFunction.addToRolePolicy(new iam.PolicyStatement({
      actions: [
        'cognito-idp:AdminCreateUser', 'cognito-idp:AdminConfirmSignUp',
        'cognito-idp:AdminSetUserPassword', 'cognito-idp:AdminInitiateAuth',
        'cognito-idp:AdminRespondToAuthChallenge', 'cognito-idp:AdminGetUser',
        'cognito-idp:AdminUpdateUserAttributes', 'cognito-idp:AdminDeleteUser',
        'cognito-idp:SignUp', 'cognito-idp:ConfirmSignUp',
        'cognito-idp:ForgotPassword', 'cognito-idp:ConfirmForgotPassword',
        'cognito-idp:ResendConfirmationCode',
      ],
      resources: [userPool.userPoolArn],
    }));

    apiFunction.addEnvironment('COGNITO_USER_POOL_ID', userPool.userPoolId);
    apiFunction.addEnvironment('COGNITO_CLIENT_ID', userPoolClient.userPoolClientId);

    apiFunction.addToRolePolicy(new iam.PolicyStatement({
      actions: ['sns:Publish'],
      resources: ['*'],
      conditions: { StringEquals: { 'aws:RequestedRegion': this.region } },
    }));

    // ==========================================
    // EXPIRATION LAMBDA (dev)
    // ==========================================
    const expirationLogGroup = new logs.LogGroup(this, 'DevExpirationLogGroup', {
      logGroupName: '/aws/lambda/CurvePilatesDevExpirationFunction',
      retention: logs.RetentionDays.ONE_WEEK,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    const expirationFunction = new lambda.Function(this, 'DevExpirationFunction', {
      runtime: lambda.Runtime.PYTHON_3_11,
      architecture: lambda.Architecture.X86_64,
      handler: 'lambda_function.lambda_handler',
      timeout: Duration.seconds(30),
      memorySize: 256,
      logGroup: expirationLogGroup,
      ...props.placement,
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
            'pip install -r requirements.txt -t /asset-output && cp lambda_function.py /asset-output',
          ],
        },
      }),
      environment: {
        EXPIRATION_SECRET: `{{resolve:secretsmanager:${appSecretsArn}:SecretString}}`,
      },
    });

    appSecret.grantRead(expirationFunction);

    new events.Rule(this, 'DevExpirationRule', {
      schedule: events.Schedule.rate(Duration.minutes(30)),
      description: 'Dev expiration processor',
    }).addTarget(new targets.LambdaFunction(expirationFunction));

    // ==========================================
    // API GATEWAY (sin dominio custom en dev)
    // ==========================================
    const httpApi = new apigatewayv2.HttpApi(this, 'DevHttpApi', {
      apiName: 'curve-pilates-dev-api',
      defaultIntegration: new integrations.HttpLambdaIntegration(
        'DevLambdaIntegration', apiFunction,
      ),
      corsPreflight: {
        allowOrigins: ['*'],
        allowMethods: [apigatewayv2.CorsHttpMethod.ANY],
        // X-Tenant-Id: el frontend lo manda en CADA request (api.ts) desde
        // que existe el modelo multi-tenant. API Gateway responde el
        // preflight OPTIONS él mismo (nunca llega al Lambda) y, si el
        // navegador pide permiso para un header que no está en esta lista,
        // API Gateway responde sin ningún header CORS en vez de negarlo
        // parcialmente — el navegador lo interpreta como bloqueo total.
        allowHeaders: ['Authorization', 'Content-Type', 'X-Tenant-Id'],
        maxAge: Duration.hours(1),
      },
    });

    // ==========================================
    // FRONTEND (S3 + CloudFront, sin dominio custom)
    // ==========================================
    const frontendBucket = new s3.Bucket(this, 'DevFrontendBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const frontendOAI = new cloudfront.OriginAccessIdentity(this, 'DevFrontendOAI');
    frontendBucket.addToResourcePolicy(new iam.PolicyStatement({
      actions: ['s3:GetObject'],
      principals: [
        new iam.CanonicalUserPrincipal(
          frontendOAI.cloudFrontOriginAccessIdentityS3CanonicalUserId,
        ),
      ],
      resources: [`${frontendBucket.bucketArn}/*`],
    }));

    const s3Origin = origins.S3BucketOrigin.withOriginAccessIdentity(frontendBucket, {
      originAccessIdentity: frontendOAI,
    });

    const devResponseHeadersPolicy = new cloudfront.ResponseHeadersPolicy(this, 'DevResponseHeadersPolicy', {
      securityHeadersBehavior: {
        contentSecurityPolicy: {
          contentSecurityPolicy: [
            "default-src 'self'",
            "script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'",
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: blob: https://curvepilates-bucket.s3.amazonaws.com https://curvepilates-bucket.s3.us-east-2.amazonaws.com",
            "font-src 'self' data:",
            "connect-src 'self' blob: https://607gbpup5b.execute-api.us-east-2.amazonaws.com https://cognito-idp.us-east-2.amazonaws.com",
            "media-src 'self' blob:",
            "worker-src blob:",
          ].join('; '),
          override: true,
        },
      },
    });

    const frontendDistribution = new cloudfront.Distribution(this, 'DevFrontendDistribution', {
      defaultBehavior: {
        origin: s3Origin,
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED,
        responseHeadersPolicy: devResponseHeadersPolicy,
      },
      defaultRootObject: 'index.html',
      errorResponses: [
        { httpStatus: 403, responseHttpStatus: 200, responsePagePath: '/index.html', ttl: Duration.seconds(0) },
        { httpStatus: 404, responseHttpStatus: 200, responsePagePath: '/index.html', ttl: Duration.seconds(0) },
      ],
      priceClass: cloudfront.PriceClass.PRICE_CLASS_100,
      // No custom domain — dev accede via <distro-id>.cloudfront.net
    });

    // El Lambda fija CORS por código a los orígenes de esta env var (default
    // en lambda.ts = solo producción) — sin esto, el navegador bloquea toda
    // llamada del frontend de dev a esta API (preflight sin
    // Access-Control-Allow-Origin), aunque curl/Postman no lo noten porque
    // no aplican CORS.
    apiFunction.addEnvironment(
      'ALLOWED_ORIGINS',
      `https://${frontendDistribution.distributionDomainName}`,
    );

    const frontendDistPath = path.join(projectRoot, 'frontend-app', 'dist');

    const buildFrontendSource = (exclude: string[]) => {
      if (fs.existsSync(frontendDistPath)) {
        return s3deploy.Source.asset(frontendDistPath, { exclude });
      }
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
              execFileSync('npx', ['expo', 'export', '--platform', 'web', '--clear'], {
                cwd: appPath,
                stdio: 'inherit',
                env: {
                  ...process.env,
                  EXPO_PUBLIC_OTP_ENABLED: otpEnabled,
                  EXPO_PUBLIC_API_URL:      process.env.DEV_API_ENDPOINT ?? '',
                  EXPO_PUBLIC_FRONTEND_URL: process.env.DEV_FRONTEND_URL ?? '',
                },
              });
              fs.cpSync(path.join(appPath, 'dist'), outputDir, { recursive: true });
              return true;
            },
          },
          image: lambda.Runtime.NODEJS_22_X.bundlingImage,
        },
      });
    };

    new s3deploy.BucketDeployment(this, 'DevStaticAssetsDeployment', {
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

    new s3deploy.BucketDeployment(this, 'DevHtmlDeployment', {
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

    // ==========================================
    // OUTPUTS
    // ==========================================
    new cdk.CfnOutput(this, 'DevApiEndpoint', {
      value: httpApi.apiEndpoint,
      description: 'Dev API Gateway endpoint',
    });
    new cdk.CfnOutput(this, 'DevFrontendUrl', {
      value: `https://${frontendDistribution.distributionDomainName}`,
      description: 'Dev CloudFront URL',
    });
    new cdk.CfnOutput(this, 'DevUserPoolId', {
      value: userPool.userPoolId,
    });
    new cdk.CfnOutput(this, 'DevUserPoolClientId', {
      value: userPoolClient.userPoolClientId,
    });
  }
}
