import { User } from '../../entities/user.entity';
import { UserStatus } from 'src/common/constants/status.enum';

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');

// User no tiene columna roles (viven en user_tenant_roles, por tenant) — se
// adjunta al vuelo, no persiste en la entidad. El frontend siempre espera
// User.roles: UserRole[] (ver src/types/index.ts), así que cualquier
// endpoint que devuelva usuarias completas debe incluirlo.
export type UserWithRoles = User & { roles: string[] };

export interface PaginatedUsers {
  users: UserWithRoles[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface UserRepositoryPort {
  create(user: Partial<User>): User;
  save(user: User): Promise<User>;
  findAll(status?: UserStatus, tenantId?: string): Promise<UserWithRoles[]>;
  findPaginated(
    page: number,
    limit: number,
    search?: string,
    status?: UserStatus,
    tenantId?: string,
  ): Promise<PaginatedUsers>;
  findById(id: string, tenantId?: string): Promise<UserWithRoles | null>;
  findByEmail(email: string): Promise<User | null>;
  findByPhone(phone: string): Promise<User | null>;
  updateById(id: string, changes: Partial<User>): Promise<void>;
  deleteById(id: string): Promise<void>;

  // A lo sumo un desafío OTP vigente por usuario — ver user-otp-challenge.entity.ts.
  setOtpChallenge(
    userId: string,
    hashedCode: string,
    expiresAt: Date,
  ): Promise<void>;
  findOtpChallenge(
    userId: string,
  ): Promise<{ code: string; expiresAt: Date } | null>;
  clearOtpChallenge(userId: string): Promise<void>;
}
