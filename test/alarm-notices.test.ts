import { test } from 'node:test';
import { App, Stack } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';

import { alarmDescription } from '../lib/alarm-notices/alarm-description';
import { AlarmNotifier } from '../lib/alarm-notices/alarm-notifier';

test('watch_alarmWithText_sendsTheNoticeToTheEmailWithTheTopicAsFallback', () => {
  const stack = new Stack(new App(), 'Sample');
  const alarm = new cloudwatch.Alarm(stack, 'Alarm', {
    metric: new cloudwatch.Metric({ namespace: 'Sample', metricName: 'Failures' }),
    threshold: 1,
    evaluationPeriods: 1,
    alarmDescription: alarmDescription({
      title: 'Falló un envío',
      happened: 'algo.',
      action: 'revisa.',
      urgency: 'alta',
      logGroupName: '/aws/lambda/Sample',
    }),
  });
  new AlarmNotifier(stack, 'Notifier', {
    system: 'Sample',
    environment: 'Test',
    recipient: 'alerts@example.com',
    senderDomain: 'example.org',
    configurationSet: 'sample-set',
    logGroupName: '/aws/lambda/SampleNotifier',
  }).watch(alarm);

  const template = Template.fromStack(stack);
  const [topicId] = Object.keys(template.findResources('AWS::SNS::Topic'));
  const [notifierId] = Object.keys(template.findResources('AWS::Lambda::Function'));

  template.hasResourceProperties('AWS::CloudWatch::Alarm', {
    AlarmActions: [{ 'Fn::GetAtt': [notifierId, 'Arn'] }],
    AlarmDescription:
      'Falló un envío\nQué pasó: algo.\nQué hacer: revisa.\nUrgencia: alta\nRegistros: /aws/lambda/Sample',
  });
  template.hasResourceProperties('AWS::Lambda::Permission', {
    Principal: 'lambda.alarms.cloudwatch.amazonaws.com',
    SourceArn: Match.anyValue(),
  });
  template.hasResourceProperties('AWS::Lambda::Function', {
    Environment: {
      Variables: Match.objectLike({
        ALARM_SENDER: 'Alertas Codelabs <alerts@example.org>',
      }),
    },
  });
  template.hasResourceProperties('AWS::IAM::Policy', {
    PolicyDocument: {
      Statement: Match.arrayWith([
        Match.objectLike({
          Action: 'ses:SendEmail',
          Resource: Match.arrayWith([
            {
              'Fn::Join': ['', Match.arrayWith([Match.stringLikeRegexp(':configuration-set/sample-set$')])],
            },
          ]),
          Condition: { StringEquals: { 'ses:FromAddress': 'alerts@example.org' } },
        }),
      ]),
    },
  });
  template.hasResourceProperties('AWS::Logs::LogGroup', {
    LogGroupName: '/aws/lambda/SampleNotifier',
  });
  template.hasResourceProperties('AWS::SES::EmailIdentity', {
    EmailIdentity: 'alerts@example.com',
  });
  template.hasResourceProperties('AWS::SNS::Subscription', {
    Endpoint: 'alerts@example.com',
    TopicArn: { Ref: topicId },
  });
  template.hasResourceProperties('AWS::Lambda::EventInvokeConfig', {
    DestinationConfig: { OnFailure: { Destination: { Ref: topicId } } },
  });
});

test('receiveBudgets_topicCreated_onlyAwsBudgetsOfTheAccountCanPublishToTheNotifier', () => {
  const stack = new Stack(new App(), 'Sample', { env: { account: '111111111111' } });
  const topic = new AlarmNotifier(stack, 'Notifier', {
    system: 'Sample',
    environment: 'Test',
    recipient: 'alerts@example.com',
    senderDomain: 'example.org',
    configurationSet: 'sample-set',
    logGroupName: '/aws/lambda/SampleNotifier',
  }).receiveBudgets();

  const template = Template.fromStack(stack);
  template.hasResourceProperties('AWS::SNS::Subscription', {
    Protocol: 'lambda',
    TopicArn: stack.resolve(topic.topicArn),
  });
  template.hasResourceProperties('AWS::SNS::TopicPolicy', {
    PolicyDocument: {
      Statement: Match.arrayWith([
        Match.objectLike({
          Effect: 'Allow',
          Principal: { Service: 'budgets.amazonaws.com' },
          Condition: { StringEquals: { 'aws:SourceAccount': '111111111111' } },
        }),
      ]),
    },
  });
});
