import * as path from 'path';
import { Duration, RemovalPolicy, Stack } from 'aws-cdk-lib';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as cloudwatchActions from 'aws-cdk-lib/aws-cloudwatch-actions';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as destinations from 'aws-cdk-lib/aws-lambda-destinations';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as ses from 'aws-cdk-lib/aws-ses';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as subscriptions from 'aws-cdk-lib/aws-sns-subscriptions';
import { Construct } from 'constructs';

import { AlarmNotifierProps } from './alarm-notifier-props';

export class AlarmNotifier extends Construct {
  private readonly notifier: lambda.Function;
  private readonly action: cloudwatch.IAlarmAction;

  constructor(scope: Construct, id: string, props: AlarmNotifierProps) {
    super(scope, id);

    const topic = new sns.Topic(this, 'Topic', { enforceSSL: true });
    topic.addSubscription(new subscriptions.EmailSubscription(props.recipient));

    const sender = `alerts@${props.senderDomain}`;
    const recipient = new ses.EmailIdentity(this, 'Recipient', {
      identity: ses.Identity.email(props.recipient),
    });

    const notifier = new lambda.Function(this, 'Function', {
      runtime: lambda.Runtime.PYTHON_3_13,
      architecture: lambda.Architecture.ARM_64,
      handler: 'alarm_notice_handler.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, 'handler'), {
        exclude: ['__pycache__'],
      }),
      memorySize: 256,
      timeout: Duration.seconds(20),
      logGroup: new logs.LogGroup(this, 'Logs', {
        logGroupName: props.logGroupName,
        retention: logs.RetentionDays.ONE_MONTH,
        removalPolicy: RemovalPolicy.RETAIN,
      }),
      environment: {
        ALARM_SYSTEM: props.system,
        ALARM_ENVIRONMENT: props.environment,
        ALARM_SENDER: `Alertas Codelabs <${sender}>`,
        ALARM_RECIPIENT: props.recipient,
        ALARM_TOPIC: topic.topicArn,
      },
      onFailure: new destinations.SnsDestination(topic),
    });
    topic.grantPublish(notifier);
    notifier.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['ses:SendEmail'],
        resources: [
          Stack.of(this).formatArn({
            service: 'ses',
            resource: 'identity',
            resourceName: props.senderDomain,
          }),
          recipient.emailIdentityArn,
          Stack.of(this).formatArn({
            service: 'ses',
            resource: 'configuration-set',
            resourceName: props.configurationSet,
          }),
        ],
        conditions: { StringEquals: { 'ses:FromAddress': sender } },
      }),
    );
    this.notifier = notifier;
    this.action = new cloudwatchActions.LambdaAction(notifier, { useUniquePermissionId: true });
  }

  watch(alarm: cloudwatch.Alarm): void {
    alarm.addAlarmAction(this.action);
  }

  receiveBudgets(): sns.Topic {
    const topic = new sns.Topic(this, 'BudgetTopic', { enforceSSL: true });
    topic.addSubscription(new subscriptions.LambdaSubscription(this.notifier));
    topic.addToResourcePolicy(
      new iam.PolicyStatement({
        principals: [new iam.ServicePrincipal('budgets.amazonaws.com')],
        actions: ['sns:Publish'],
        resources: [topic.topicArn],
        conditions: { StringEquals: { 'aws:SourceAccount': Stack.of(this).account } },
      }),
    );
    return topic;
  }
}
