import { Request } from 'express';

export interface AuthenticatedUser {
  sub: string;
  email: string;
  role?: string;
}

export interface DatabaseAuthorizedUser extends AuthenticatedUser {
  databaseId: string;
  databaseRoles: string[];
}

export interface DatabaseAuthorizedRequest extends Request {
  user: DatabaseAuthorizedUser;
  tenantId?: string;
}
