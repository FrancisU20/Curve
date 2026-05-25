#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { CurvePilatesDevStack } from '../lib/curve-pilates-dev-stack';

const app = new cdk.App();

new CurvePilatesDevStack(app, 'CurvePilatesDevStack', {
  synthesizer: new cdk.CliCredentialsStackSynthesizer(),
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region:  process.env.CDK_DEFAULT_REGION ?? process.env.AWS_REGION ?? 'us-east-2',
  },
});
