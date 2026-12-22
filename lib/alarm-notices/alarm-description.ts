import { AlarmText } from './alarm-text';

export const alarmDescription = (text: AlarmText): string =>
  [
    text.title,
    `Qué pasó: ${text.happened}`,
    `Qué hacer: ${text.action}`,
    `Urgencia: ${text.urgency}`,
    `Registros: ${text.logGroupName}`,
  ].join('\n');
