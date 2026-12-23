import { Request } from 'express';

export type LoggedRequest = Request & {
  user?: { sub?: string };
  lambdaErrorLogged?: boolean;
};
