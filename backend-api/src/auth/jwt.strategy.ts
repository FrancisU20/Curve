import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-jwt';
import { cognitoJwtOptions } from './cognito-jwt-options';

export interface CognitoJwtPayload {
  sub: string;
  username?: string;
  email?: string;
  email_verified?: boolean | string;
  'custom:role'?: string;
}

function hasUnverifiedEmail(payload: CognitoJwtPayload): boolean {
  return Boolean(payload.email) && String(payload.email_verified) !== 'true';
}

export function mapCognitoIdentity(payload: CognitoJwtPayload) {
  if (hasUnverifiedEmail(payload)) return null;

  return {
    sub: payload.sub,
    email: payload.email ?? payload.username,
    role: payload['custom:role'],
  };
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super(cognitoJwtOptions(false));
  }

  async validate(payload: CognitoJwtPayload) {
    return mapCognitoIdentity(payload);
  }
}
