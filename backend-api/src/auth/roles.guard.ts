import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { DatabaseAuthorizedRequest } from './authenticated-request';
import { ROLES_KEY } from './roles.decorator';

interface AuthorizedUserRow {
  id: string;
  role: string;
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles?.length) return true;

    const request = context
      .switchToHttp()
      .getRequest<DatabaseAuthorizedRequest>();
    const email = request.user?.email;
    if (!email) {
      throw new ForbiddenException(
        'No tienes permisos para acceder a este recurso administrativo.',
      );
    }

    const [user]: AuthorizedUserRow[] = await this.dataSource.query(
      `SELECT id, role FROM users WHERE lower(email) = lower($1) AND status = 'A' LIMIT 1`,
      [email],
    );
    if (!user || !requiredRoles.includes(user.role)) {
      throw new ForbiddenException(
        'No tienes permisos para acceder a este recurso administrativo.',
      );
    }

    request.user.databaseId = user.id;
    request.user.databaseRole = user.role;

    return true;
  }
}
