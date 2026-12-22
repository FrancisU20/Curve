import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { RECENT_SESSION } from './recent-session.strategy';

@Injectable()
export class OptionalRecentSessionGuard extends AuthGuard(RECENT_SESSION) {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    try {
      await super.canActivate(context);
    } catch {
      context.switchToHttp().getRequest().user = null;
    }
    return true;
  }

  handleRequest<TUser>(_error: unknown, user: TUser | false): TUser {
    return (user || null) as TUser;
  }
}
