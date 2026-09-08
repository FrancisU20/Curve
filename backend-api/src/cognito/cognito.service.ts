import { Injectable, Logger } from '@nestjs/common';
import { AWS_REGION } from 'src/common/config/aws.config';
import { toE164Ecuador } from 'src/common/helpers/phone.helper';
import {
  CognitoIdentityProviderClient,
  AdminInitiateAuthCommand,
  AdminRespondToAuthChallengeCommand,
  InitiateAuthCommand,
  AdminCreateUserCommand,
  AdminSetUserPasswordCommand,
  AdminConfirmSignUpCommand,
  AdminGetUserCommand,
  AdminDeleteUserCommand,
  AdminDisableUserCommand,
  AdminUpdateUserAttributesCommand,
  SignUpCommand,
  ConfirmSignUpCommand,
  ForgotPasswordCommand,
  ConfirmForgotPasswordCommand,
  ResendConfirmationCodeCommand,
  MessageActionType,
  ChallengeNameType,
  AuthFlowType,
} from '@aws-sdk/client-cognito-identity-provider';
import { selectApiBearerToken } from './cognito-token';

export interface CognitoAuthResult {
  authenticated: boolean;
  accessToken?: string;
  refreshToken?: string;
  challengeName?: string;
  session?: string;
}

export type CognitoUserStatus =
  | 'UNCONFIRMED'
  | 'CONFIRMED'
  | 'ARCHIVED'
  | 'COMPROMISED'
  | 'UNKNOWN'
  | 'RESET_REQUIRED'
  | 'FORCE_CHANGE_PASSWORD'
  | 'EXTERNAL_PROVIDER';

@Injectable()
export class CognitoService {
  private readonly client = new CognitoIdentityProviderClient({
    region: AWS_REGION,
  });
  private readonly logger = new Logger(CognitoService.name);

  private readonly poolId: string;
  private readonly clientId: string;

  constructor() {
    const poolId = process.env.COGNITO_USER_POOL_ID;
    const clientId = process.env.COGNITO_CLIENT_ID;
    if (!poolId) throw new Error('Missing env var: COGNITO_USER_POOL_ID');
    if (!clientId) throw new Error('Missing env var: COGNITO_CLIENT_ID');
    this.poolId = poolId;
    this.clientId = clientId;
  }

  async signIn(email: string, password: string): Promise<CognitoAuthResult> {
    const res = await this.client.send(
      new AdminInitiateAuthCommand({
        UserPoolId: this.poolId,
        ClientId: this.clientId,
        AuthFlow: AuthFlowType.ADMIN_USER_PASSWORD_AUTH,
        AuthParameters: { USERNAME: email, PASSWORD: password },
      }),
    );

    if (res.ChallengeName === ChallengeNameType.NEW_PASSWORD_REQUIRED) {
      return {
        authenticated: false,
        challengeName: 'NEW_PASSWORD_REQUIRED',
        session: res.Session,
      };
    }

    return {
      authenticated: true,
      accessToken: selectApiBearerToken(res.AuthenticationResult),
      refreshToken: res.AuthenticationResult?.RefreshToken,
    };
  }

  async completeNewPassword(
    email: string,
    newPassword: string,
    session: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const res = await this.client.send(
      new AdminRespondToAuthChallengeCommand({
        UserPoolId: this.poolId,
        ClientId: this.clientId,
        ChallengeName: ChallengeNameType.NEW_PASSWORD_REQUIRED,
        Session: session,
        ChallengeResponses: { USERNAME: email, NEW_PASSWORD: newPassword },
      }),
    );
    return {
      accessToken: selectApiBearerToken(res.AuthenticationResult) ?? '',
      refreshToken: res.AuthenticationResult?.RefreshToken ?? '',
    };
  }

  async refreshAccessToken(refreshToken: string): Promise<string> {
    const res = await this.client.send(
      new InitiateAuthCommand({
        AuthFlow: AuthFlowType.REFRESH_TOKEN_AUTH,
        ClientId: this.clientId,
        AuthParameters: { REFRESH_TOKEN: refreshToken },
      }),
    );
    const accessToken = selectApiBearerToken(res.AuthenticationResult);
    if (!accessToken)
      throw new Error(
        'Token refresh failed: no bearer token in Cognito response',
      );
    return accessToken;
  }

  async signUp(
    email: string,
    password: string,
    role: string,
    dniNumber: string,
    phone?: string,
  ): Promise<void> {
    await this.client.send(
      new SignUpCommand({
        ClientId: this.clientId,
        Username: email,
        Password: password,
        UserAttributes: [
          { Name: 'email', Value: email },
          ...(phone
            ? [{ Name: 'phone_number', Value: this.formatPhone(phone) }]
            : []),
          { Name: 'custom:role', Value: role },
          { Name: 'custom:dniNumber', Value: dniNumber },
        ],
      }),
    );
  }

  async confirmSignUp(email: string, code: string): Promise<void> {
    await this.client.send(
      new ConfirmSignUpCommand({
        ClientId: this.clientId,
        Username: email,
        ConfirmationCode: code,
      }),
    );
  }

  async adminConfirmSignUp(email: string): Promise<void> {
    await this.client.send(
      new AdminConfirmSignUpCommand({
        UserPoolId: this.poolId,
        Username: email,
      }),
    );
  }

  async resendConfirmationCode(email: string): Promise<void> {
    await this.client.send(
      new ResendConfirmationCodeCommand({
        ClientId: this.clientId,
        Username: email,
      }),
    );
  }

  async forgotPassword(email: string): Promise<void> {
    await this.client.send(
      new ForgotPasswordCommand({ ClientId: this.clientId, Username: email }),
    );
  }

  async confirmForgotPassword(
    email: string,
    code: string,
    newPassword: string,
  ): Promise<void> {
    await this.client.send(
      new ConfirmForgotPasswordCommand({
        ClientId: this.clientId,
        Username: email,
        ConfirmationCode: code,
        Password: newPassword,
      }),
    );
  }

  /** Used by the migration script and admin user creation */
  async adminCreateUser(
    email: string,
    temporaryPassword: string,
    role: string,
    dniNumber: string,
    phone?: string,
  ): Promise<void> {
    await this.client.send(
      new AdminCreateUserCommand({
        UserPoolId: this.poolId,
        Username: email,
        TemporaryPassword: temporaryPassword,
        MessageAction: MessageActionType.SUPPRESS,
        UserAttributes: [
          { Name: 'email', Value: email },
          { Name: 'email_verified', Value: 'true' },
          ...(phone
            ? [
                { Name: 'phone_number', Value: this.formatPhone(phone) },
                { Name: 'phone_number_verified', Value: 'true' },
              ]
            : []),
          { Name: 'custom:role', Value: role },
          { Name: 'custom:dniNumber', Value: dniNumber },
        ],
      }),
    );
  }

  async adminCreateConfirmedUser(
    email: string,
    password: string,
    role: string,
    dniNumber: string,
    phone?: string,
  ): Promise<void> {
    await this.adminCreateUser(email, password, role, dniNumber, phone);
    await this.adminSetPermanentPassword(email, password);
  }

  async adminSetPermanentPassword(
    email: string,
    password: string,
  ): Promise<void> {
    await this.client.send(
      new AdminSetUserPasswordCommand({
        UserPoolId: this.poolId,
        Username: email,
        Password: password,
        Permanent: true,
      }),
    );
  }

  /** Set a permanent password — used after adminCreateUser to keep FORCE_CHANGE_PASSWORD state */
  async adminSetTemporaryPassword(
    email: string,
    temporaryPassword: string,
  ): Promise<void> {
    await this.client.send(
      new AdminSetUserPasswordCommand({
        UserPoolId: this.poolId,
        Username: email,
        Password: temporaryPassword,
        Permanent: false, // keeps FORCE_CHANGE_PASSWORD so user must set their own
      }),
    );
  }

  async adminDeleteUser(email: string): Promise<void> {
    try {
      await this.client.send(
        new AdminDeleteUserCommand({
          UserPoolId: this.poolId,
          Username: email,
        }),
      );
    } catch (e) {
      if (e instanceof Error && e.name === 'UserNotFoundException') {
        this.logger.warn(
          `adminDeleteUser: user not found in Cognito — ${email}`,
        );
        return;
      }
      throw e;
    }
  }

  // Deshabilita en vez de eliminar: la identidad Cognito se conserva para
  // que la clienta pueda reactivarse sin recrear la cuenta, consistente con
  // el borrado lógico del lado de Postgres.
  async adminDisableUser(email: string): Promise<void> {
    try {
      await this.client.send(
        new AdminDisableUserCommand({
          UserPoolId: this.poolId,
          Username: email,
        }),
      );
    } catch (e) {
      if (e instanceof Error && e.name === 'UserNotFoundException') {
        this.logger.warn(
          `adminDisableUser: user not found in Cognito — ${email}`,
        );
        return;
      }
      throw e;
    }
  }

  async adminUserExists(email: string): Promise<boolean> {
    try {
      await this.client.send(
        new AdminGetUserCommand({ UserPoolId: this.poolId, Username: email }),
      );
      return true;
    } catch (e) {
      if (e instanceof Error && e.name === 'UserNotFoundException')
        return false;
      throw e;
    }
  }

  async adminGetUserStatus(email: string): Promise<CognitoUserStatus | null> {
    try {
      const res = await this.client.send(
        new AdminGetUserCommand({ UserPoolId: this.poolId, Username: email }),
      );
      return (res.UserStatus as CognitoUserStatus | undefined) ?? null;
    } catch (e) {
      if (e instanceof Error && e.name === 'UserNotFoundException') return null;
      throw e;
    }
  }

  async adminUpdateUserAttributes(
    email: string,
    role: string,
    dniNumber: string,
  ): Promise<void> {
    await this.client.send(
      new AdminUpdateUserAttributesCommand({
        UserPoolId: this.poolId,
        Username: email,
        UserAttributes: [
          { Name: 'custom:role', Value: role },
          { Name: 'custom:dniNumber', Value: dniNumber },
        ],
      }),
    );
  }

  async adminMarkEmailAndPhoneVerified(
    email: string,
    phone: string,
  ): Promise<void> {
    await this.client.send(
      new AdminUpdateUserAttributesCommand({
        UserPoolId: this.poolId,
        Username: email,
        UserAttributes: [
          { Name: 'email_verified', Value: 'true' },
          { Name: 'phone_number', Value: this.formatPhone(phone) },
          { Name: 'phone_number_verified', Value: 'true' },
        ],
      }),
    );
  }

  private formatPhone(phone: string): string {
    return toE164Ecuador(phone);
  }
}
