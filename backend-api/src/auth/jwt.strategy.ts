import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import * as jwksRsa from 'jwks-rsa';

export interface CognitoJwtPayload {
  sub: string;
  username?: string;
  email?: string;
  'custom:role'?: string;
}

export function mapCognitoIdentity(payload: CognitoJwtPayload) {
  return {
    sub: payload.sub,
    email: payload.email ?? payload.username,
    role: payload['custom:role'],
  };
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKeyProvider: jwksRsa.passportJwtSecret({
        cache: true,
        rateLimit: true,
        jwksRequestsPerMinute: 5,
        jwksUri: `https://cognito-idp.${process.env.AWS_REGION ?? 'us-east-2'}.amazonaws.com/${process.env.COGNITO_USER_POOL_ID}/.well-known/jwks.json`,
      }),
      algorithms: ['RS256'],
    });
  }

  async validate(payload: CognitoJwtPayload) {
    return mapCognitoIdentity(payload);
  }
}
