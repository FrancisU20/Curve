import { StackProps } from 'aws-cdk-lib';

import { FunctionPlacement } from './function-placement';

export interface PlacedStackProps extends StackProps {
  readonly placement: FunctionPlacement;
}
