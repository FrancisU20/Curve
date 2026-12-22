import { test } from 'node:test';
import { App, Stack } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';

import { alarmDescription } from '../lib/alarm-notices/alarm-description';
import { AlarmNotifier } from '../lib/alarm-notices/alarm-notifier';
import { logGroupUrl } from '../lib/alarm-notices/log-group-url';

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
    }),
  });
  new AlarmNotifier(stack, 'Notifier', {
    project: 'Sample',
    stage: 'Test',
    recipient: 'alerts@example.com',
    senderDomain: 'example.org',
    configurationSet: 'sample-set',
    appUrl: 'https://example.org',
    logsUrl: logGroupUrl('us-east-2', '/aws/lambda/Sample'),
    logGroupName: '/aws/lambda/SampleNotifier',
  }).watch(alarm);

  const template = Template.fromStack(stack);
  const [topicId] = Object.keys(template.findResources('AWS::SNS::Topic'));
  const [notifierId] = Object.keys(template.findResources('AWS::Lambda::Function'));

  template.hasResourceProperties('AWS::CloudWatch::Alarm', {
    AlarmActions: [{ 'Fn::GetAtt': [notifierId, 'Arn'] }],
    AlarmDescription: 'Falló un envío\nQué pasó: algo.\nQué hacer: revisa.\nUrgencia: alta',
  });
  template.hasResourceProperties('AWS::Lambda::Permission', {
    Principal: 'lambda.alarms.cloudwatch.amazonaws.com',
    SourceArn: Match.anyValue(),
  });
  template.hasResourceProperties('AWS::Lambda::Function', {
    Environment: {
      Variables: Match.objectLike({
        ALARM_SENDER: 'Sample <alerts@example.org>',
        ALARM_LOGS_URL: Match.stringLikeRegexp('log-group/\\$252Faws\\$252Flambda\\$252FSample$'),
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
