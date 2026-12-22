import { selectApiBearerToken } from '../cognito/cognito-token';
import { mapCognitoIdentity } from './jwt.strategy';

describe('Cognito API bearer identity', () => {
  it('uses the ID token because it carries the signed email claim', () => {
    expect(
      selectApiBearerToken({
        IdToken: 'signed-id-token',
        AccessToken: 'access-token-without-email',
      }),
    ).toBe('signed-id-token');
  });

  it('keeps the access token as a compatibility fallback', () => {
    expect(selectApiBearerToken({ AccessToken: 'legacy-access-token' })).toBe(
      'legacy-access-token',
    );
  });

  it('prefers the signed email over Cognito internal username', () => {
    expect(
      mapCognitoIdentity({
        sub: 'cognito-sub',
        username: 'internal-cognito-username',
        email: 'admin@curvexperience.com',
        email_verified: true,
        'custom:role': 'admin',
      }),
    ).toEqual({
      sub: 'cognito-sub',
      email: 'admin@curvexperience.com',
      role: 'admin',
    });
  });

  it.each([false, 'false', undefined])(
    'mapCognitoIdentity_EmailVerified%s_RejectsTheIdentity',
    (emailVerified) => {
      expect(
        mapCognitoIdentity({
          sub: 'cognito-sub',
          email: 'client@test.dev',
          email_verified: emailVerified,
        }),
      ).toBeNull();
    },
  );
});
