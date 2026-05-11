#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { CurvePilatesRootStack } from '../lib/curve-pilates-root-stack';

const app = new cdk.App();

new CurvePilatesRootStack(app, 'CurvePilatesLambdaStack', {
  // Use CLI credentials directly — no bootstrap roles needed.
  synthesizer: new cdk.CliCredentialsStackSynthesizer(),
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION ?? process.env.AWS_REGION ?? 'us-east-2',
  },
});
