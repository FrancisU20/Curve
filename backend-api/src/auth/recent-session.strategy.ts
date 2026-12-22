import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-jwt';
import { cognitoJwtOptions } from './cognito-jwt-options';
import { CognitoJwtPayload, mapCognitoIdentity } from './jwt.strategy';

export const RECENT_SESSION = 'recent-session';
const EXPIRED_SESSION_GRACE_SECONDS = 24 * 60 * 60;
const MILLISECONDS_PER_SECOND = 1000;

@Injectable()
export class RecentSessionStrategy extends PassportStrategy(
  Strategy,
  RECENT_SESSION,
) {
  constructor() {
    super(cognitoJwtOptions(true));
  }

  validate(payload: CognitoJwtPayload & { exp: number }) {
    const acceptedUntil = payload.exp + EXPIRED_SESSION_GRACE_SECONDS;
    return acceptedUntil > Date.now() / MILLISECONDS_PER_SECOND
      ? mapCognitoIdentity(payload)
      : null;
  }
}
