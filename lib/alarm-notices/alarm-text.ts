import { AlarmUrgency } from './alarm-urgency';

export interface AlarmText {
  readonly title: string;
  readonly happened: string;
  readonly action: string;
  readonly urgency: AlarmUrgency;
  readonly logGroupName: string;
}
