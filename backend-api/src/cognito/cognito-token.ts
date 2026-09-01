import type { AuthenticationResultType } from '@aws-sdk/client-cognito-identity-provider';

export function selectApiBearerToken(
  authenticationResult?: AuthenticationResultType,
): string | undefined {
  return authenticationResult?.IdToken ?? authenticationResult?.AccessToken;
}
