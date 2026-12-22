#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { CurvePilatesRootStack } from '../lib/curve-pilates-root-stack';
import { CurvePilatesNetworkStack } from '../lib/private-network/curve-pilates-network-stack';

const app = new cdk.App();
const env = {
  account: process.env.CDK_DEFAULT_ACCOUNT,
  region: process.env.CDK_DEFAULT_REGION ?? process.env.AWS_REGION ?? 'us-east-2',
};
const network = new CurvePilatesNetworkStack(app, 'CurvePilatesNetworkStack', { env });

new CurvePilatesRootStack(app, 'CurvePilatesLambdaStack', { env, placement: network.placement });
