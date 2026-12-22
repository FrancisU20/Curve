import { test } from 'node:test';
import { App, Stack } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import * as lambda from 'aws-cdk-lib/aws-lambda';

import { CurvePilatesNetworkStack } from '../lib/private-network/curve-pilates-network-stack';

test('placement_functionInPrivateSubnets_hasNoPublicAddressAndKeepsTheDatabaseGroup', () => {
  const app = new App({
    context: { 'curve:vpcId': 'vpc-sample', 'curve:databaseClientSecurityGroupId': 'sg-sample' },
  });
  const env = { account: '111111111111', region: 'us-east-2' };
  const network = new CurvePilatesNetworkStack(app, 'Network', { env });
  const consumer = new Stack(app, 'Consumer', { env });
  new lambda.Function(consumer, 'Function', {
    runtime: lambda.Runtime.NODEJS_22_X,
    handler: 'index.handler',
    code: lambda.Code.fromInline('exports.handler = () => undefined;'),
    ...network.placement,
  });

  const template = Template.fromStack(network);
  template.allResourcesProperties('AWS::EC2::Subnet', { MapPublicIpOnLaunch: Match.absent() });
  template.resourceCountIs('AWS::EC2::NatGateway', 0);
  template.hasResourceProperties('AWS::EC2::Route', {
    DestinationIpv6CidrBlock: '::/0',
    EgressOnlyInternetGatewayId: Match.anyValue(),
  });
  Template.fromStack(consumer).hasResourceProperties('AWS::Lambda::Function', {
    VpcConfig: {
      Ipv6AllowedForDualStack: true,
      SecurityGroupIds: Match.arrayWith(['sg-sample']),
    },
  });
});
