import { Injectable } from '@nestjs/common';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import { Brackets, DataSource, ILike, Repository } from 'typeorm';
import { User } from '../../entities/user.entity';
import {
  PaginatedUsers,
  UserRepositoryPort,
  UserWithRoles,
} from '../../domain/ports/user.repository.port';
import { UserStatus } from 'src/common/constants/status.enum';

@Injectable()
export class UserTypeOrmRepository implements UserRepositoryPort {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  create(user: Partial<User>): User {
    return this.userRepository.create(user);
  }

  save(user: User): Promise<User> {
    return this.userRepository.save(user);
  }

  // tenantId acota a usuarios con una fila activa en user_tenant_roles para
  // ese tenant — sin esto, un admin veía clientas de TODOS los tenants, no
  // solo las suyas. User no declara la relación (es identidad global,
  // user_tenant_roles vive en el módulo auth), así que se resuelve con un
  // EXISTS en vez de un join declarado en la entidad.
  private scopeToTenant(
    qb: ReturnType<Repository<User>['createQueryBuilder']>,
    tenantId?: string,
  ) {
    if (!tenantId) return qb;
    // "user" sin comillas es palabra reservada en Postgres (equivale a
    // CURRENT_USER) — con el alias "user".id sin comillas, Postgres
    // interpreta CURRENT_USER.id y falla con "syntax error at or near .".
    return qb.andWhere(
      `EXISTS (
        SELECT 1 FROM user_tenant_roles utr
        WHERE utr.user_id = "user".id
          AND utr.tenant_id = :tenantId
          AND utr.deleted_at IS NULL
      )`,
      { tenantId },
    );
  }

  // User no tiene columna roles — se adjunta en un segundo query batch
  // (nunca N+1) contra user_tenant_roles, acotado al tenant consultado. Sin
  // tenantId no hay un tenant único contra el cual resolver "el rol", así
  // que cada usuaria queda con roles: [] en vez de mezclar roles de tenants
  // distintos.
  private async attachRoles(
    users: User[],
    tenantId?: string,
  ): Promise<UserWithRoles[]> {
    if (!users.length) return [];
    if (!tenantId) return users.map((u) => ({ ...u, roles: [] }));

    const ids = users.map((u) => u.id);
    const rows: { user_id: string; code: string }[] =
      await this.dataSource.query(
        `SELECT utr.user_id, r.code
       FROM user_tenant_roles utr
       JOIN roles r ON r.id = utr.role_id AND r.deleted_at IS NULL
       WHERE utr.tenant_id = $1 AND utr.deleted_at IS NULL AND utr.user_id = ANY($2)`,
        [tenantId, ids],
      );

    const rolesByUser = new Map<string, string[]>();
    for (const row of rows) {
      const arr = rolesByUser.get(row.user_id) ?? [];
      arr.push(row.code);
      rolesByUser.set(row.user_id, arr);
    }

    return users.map((u) => ({ ...u, roles: rolesByUser.get(u.id) ?? [] }));
  }

  async findAll(
    status?: UserStatus,
    tenantId?: string,
  ): Promise<UserWithRoles[]> {
    const qb = this.userRepository.createQueryBuilder('user');
    if (status) qb.andWhere('user.status = :status', { status });
    this.scopeToTenant(qb, tenantId);
    const users = await qb.getMany();
    return this.attachRoles(users, tenantId);
  }

  async findPaginated(
    page: number,
    limit: number,
    search?: string,
    status?: UserStatus,
    tenantId?: string,
  ): Promise<PaginatedUsers> {
    const skip = (page - 1) * limit;

    const qb = this.userRepository.createQueryBuilder('user');
    if (status) qb.andWhere('user.status = :status', { status });
    this.scopeToTenant(qb, tenantId);
    if (search) {
      qb.andWhere(
        new Brackets((sub) => {
          sub
            .where('user.name ILIKE :search', { search: `%${search}%` })
            .orWhere('user.lastname ILIKE :search', { search: `%${search}%` })
            .orWhere('user.dniNumber ILIKE :search', { search: `%${search}%` })
            .orWhere('user.email ILIKE :search', { search: `%${search}%` });
        }),
      );
    }

    const [rawUsers, total] = await qb
      .orderBy('user.name', 'ASC')
      .addOrderBy('user.id', 'ASC')
      .skip(skip)
      .take(limit)
      .getManyAndCount();

    const users = await this.attachRoles(rawUsers, tenantId);
    return { users, total, page, limit, pages: Math.ceil(total / limit) };
  }

  async findById(id: string, tenantId?: string): Promise<UserWithRoles | null> {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) return null;
    const [withRoles] = await this.attachRoles([user], tenantId);
    return withRoles;
  }

  findByEmail(email: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { email: ILike(email.trim()) },
    });
  }

  findByPhone(phone: string): Promise<User | null> {
    return this.userRepository.findOne({ where: { phone } });
  }

  async updateById(id: string, changes: Partial<User>): Promise<void> {
    await this.userRepository.update(id, changes);
  }

  async deleteById(id: string): Promise<void> {
    await this.userRepository.softDelete({ id });
  }
}
