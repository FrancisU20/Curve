import * as path from 'path';
import { Duration } from 'aws-cdk-lib';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as cloudwatchActions from 'aws-cdk-lib/aws-cloudwatch-actions';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as destinations from 'aws-cdk-lib/aws-lambda-destinations';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as subscriptions from 'aws-cdk-lib/aws-sns-subscriptions';
import { Construct } from 'constructs';

import { AlarmNotifierProps } from './alarm-notifier-props';

export class AlarmNotifier extends Construct {
  private readonly action: cloudwatch.IAlarmAction;

  constructor(scope: Construct, id: string, props: AlarmNotifierProps) {
    super(scope, id);

    const topic = new sns.Topic(this, 'Topic', { enforceSSL: true });
    topic.addSubscription(new subscriptions.EmailSubscription(props.email));

    const notifier = new lambda.Function(this, 'Function', {
      runtime: lambda.Runtime.PYTHON_3_13,
      architecture: lambda.Architecture.ARM_64,
      handler: 'alarm_notice_handler.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, 'handler'), {
        exclude: ['__pycache__'],
      }),
      memorySize: 256,
      timeout: Duration.seconds(10),
      logGroup: new logs.LogGroup(this, 'Logs', { retention: logs.RetentionDays.ONE_MONTH }),
      environment: { ALARM_PROJECT: props.project, ALARM_TOPIC: topic.topicArn },
      onFailure: new destinations.SnsDestination(topic),
    });
    topic.grantPublish(notifier);
    this.action = new cloudwatchActions.LambdaAction(notifier, { useUniquePermissionId: true });
  }

  watch(alarm: cloudwatch.Alarm): void {
    alarm.addAlarmAction(this.action);
  }
}
