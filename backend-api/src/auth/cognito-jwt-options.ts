import { ExtractJwt, StrategyOptionsWithoutRequest } from 'passport-jwt';
import * as jwksRsa from 'jwks-rsa';

export function cognitoJwtOptions(
  ignoreExpiration: boolean,
): StrategyOptionsWithoutRequest {
  return {
    jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
    ignoreExpiration,
    secretOrKeyProvider: jwksRsa.passportJwtSecret({
      cache: true,
      rateLimit: true,
      jwksRequestsPerMinute: 5,
      jwksUri: `https://cognito-idp.${process.env.AWS_REGION ?? 'us-east-2'}.amazonaws.com/${process.env.COGNITO_USER_POOL_ID}/.well-known/jwks.json`,
    }),
    algorithms: ['RS256'],
  };
}
