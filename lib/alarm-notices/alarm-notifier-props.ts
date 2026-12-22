export interface AlarmNotifierProps {
  readonly project: string;
  readonly stage: string;
  readonly recipient: string;
  readonly senderDomain: string;
  readonly configurationSet: string;
  readonly appUrl: string;
  readonly logsUrl: string;
  readonly logGroupName: string;
}
