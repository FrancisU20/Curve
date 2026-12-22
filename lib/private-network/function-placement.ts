import * as lambda from 'aws-cdk-lib/aws-lambda';

export type FunctionPlacement = Required<
  Pick<
    lambda.FunctionOptions,
    'vpc' | 'vpcSubnets' | 'securityGroups' | 'ipv6AllowedForDualStack'
  >
>;
