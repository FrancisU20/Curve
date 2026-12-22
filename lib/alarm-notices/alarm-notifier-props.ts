export interface AlarmNotifierProps {
  readonly system: string;
  readonly environment: string;
  readonly recipient: string;
  readonly senderDomain: string;
  readonly configurationSet: string;
  readonly logGroupName: string;
}
