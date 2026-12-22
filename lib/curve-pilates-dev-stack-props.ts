import { StackProps } from 'aws-cdk-lib';

import { FunctionPlacement } from './private-network/function-placement';

export interface CurvePilatesDevStackProps extends StackProps {
  readonly placement: FunctionPlacement;
}
