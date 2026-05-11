import { Injectable, Logger } from '@nestjs/common';
import {
  CognitoIdentityProviderClient,
  AdminInitiateAuthCommand,
  AdminRespondToAuthChallengeCommand,
  AdminCreateUserCommand,
  AdminSetUserPasswordCommand,
  AdminGetUserCommand,
  AdminDeleteUserCommand,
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

export interface CognitoAuthResult {
  authenticated: boolean;
  challengeName?: string;
  session?: string;
}

@Injectable()
export class CognitoService {
  private readonly client = new CognitoIdentityProviderClient({
    region: process.env.AWS_REGION ?? 'us-east-2',
  });
  private readonly logger = new Logger(CognitoService.name);

  private get poolId(): string {
    return process.env.COGNITO_USER_POOL_ID!;
  }
  private get clientId(): string {
    return process.env.COGNITO_CLIENT_ID!;
  }

  async signIn(email: string, password: string): Promise<CognitoAuthResult> {
    const res = await this.client.send(
      new AdminInitiateAuthCommand({
        UserPoolId:     this.poolId,
        ClientId:       this.clientId,
        AuthFlow:       AuthFlowType.ADMIN_USER_PASSWORD_AUTH,
        AuthParameters: { USERNAME: email, PASSWORD: password },
      }),
    );

    if (res.ChallengeName === ChallengeNameType.NEW_PASSWORD_REQUIRED) {
      return { authenticated: false, challengeName: 'NEW_PASSWORD_REQUIRED', session: res.Session };
    }

    return { authenticated: true };
  }

  async completeNewPassword(email: string, newPassword: string, session: string): Promise<void> {
    await this.client.send(
      new AdminRespondToAuthChallengeCommand({
        UserPoolId:     this.poolId,
        ClientId:       this.clientId,
        ChallengeName:  ChallengeNameType.NEW_PASSWORD_REQUIRED,
        Session:        session,
        ChallengeResponses: { USERNAME: email, NEW_PASSWORD: newPassword },
      }),
    );
  }

  async signUp(email: string, password: string, role: string, dniNumber: string): Promise<void> {
    await this.client.send(
      new SignUpCommand({
        ClientId: this.clientId,
        Username: email,
        Password: password,
        UserAttributes: [
          { Name: 'email',               Value: email     },
          { Name: 'custom:role',          Value: role      },
          { Name: 'custom:dniNumber',     Value: dniNumber },
        ],
      }),
    );
  }

  async confirmSignUp(email: string, code: string): Promise<void> {
    await this.client.send(
      new ConfirmSignUpCommand({
        ClientId:         this.clientId,
        Username:         email,
        ConfirmationCode: code,
      }),
    );
  }

  async resendConfirmationCode(email: string): Promise<void> {
    await this.client.send(
      new ResendConfirmationCodeCommand({ ClientId: this.clientId, Username: email }),
    );
  }

  async forgotPassword(email: string): Promise<void> {
    await this.client.send(
      new ForgotPasswordCommand({ ClientId: this.clientId, Username: email }),
    );
  }

  async confirmForgotPassword(email: string, code: string, newPassword: string): Promise<void> {
    await this.client.send(
      new ConfirmForgotPasswordCommand({
        ClientId:         this.clientId,
        Username:         email,
        ConfirmationCode: code,
        Password:         newPassword,
      }),
    );
  }

  /** Used by the migration script and admin user creation */
  async adminCreateUser(email: string, temporaryPassword: string, role: string, dniNumber: string): Promise<void> {
    await this.client.send(
      new AdminCreateUserCommand({
        UserPoolId:        this.poolId,
        Username:          email,
        TemporaryPassword: temporaryPassword,
        MessageAction:     MessageActionType.SUPPRESS,
        UserAttributes: [
          { Name: 'email',               Value: email     },
          { Name: 'email_verified',       Value: 'true'   },
          { Name: 'custom:role',          Value: role      },
          { Name: 'custom:dniNumber',     Value: dniNumber },
        ],
      }),
    );
  }

  /** Set a permanent password — used after adminCreateUser to keep FORCE_CHANGE_PASSWORD state */
  async adminSetTemporaryPassword(email: string, temporaryPassword: string): Promise<void> {
    await this.client.send(
      new AdminSetUserPasswordCommand({
        UserPoolId: this.poolId,
        Username:   email,
        Password:   temporaryPassword,
        Permanent:  false, // keeps FORCE_CHANGE_PASSWORD so user must set their own
      }),
    );
  }

  async adminDeleteUser(email: string): Promise<void> {
    try {
      await this.client.send(
        new AdminDeleteUserCommand({ UserPoolId: this.poolId, Username: email }),
      );
    } catch (e: any) {
      if (e.name !== 'UserNotFoundException') throw e;
    }
  }

  async adminUserExists(email: string): Promise<boolean> {
    try {
      await this.client.send(
        new AdminGetUserCommand({ UserPoolId: this.poolId, Username: email }),
      );
      return true;
    } catch (e: any) {
      if (e.name === 'UserNotFoundException') return false;
      throw e;
    }
  }

  async adminUpdateUserAttributes(email: string, role: string, dniNumber: string): Promise<void> {
    await this.client.send(
      new AdminUpdateUserAttributesCommand({
        UserPoolId: this.poolId,
        Username:   email,
        UserAttributes: [
          { Name: 'custom:role',      Value: role      },
          { Name: 'custom:dniNumber', Value: dniNumber },
        ],
      }),
    );
  }
}
