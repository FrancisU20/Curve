const encodeConsoleName = (name: string): string =>
  encodeURIComponent(encodeURIComponent(name)).replace(/%/g, '$');

export const logGroupUrl = (region: string, name: string): string =>
  `https://${region}.console.aws.amazon.com/cloudwatch/home?region=${region}#logsV2:log-groups/log-group/${encodeConsoleName(name)}`;
