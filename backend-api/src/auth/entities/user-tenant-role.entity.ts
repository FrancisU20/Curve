import {
  Entity,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  DeleteDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { User } from 'src/users/entities/user.entity';
import { Tenant } from 'src/tenants/entities/tenant.entity';
import { Role } from './role.entity';

/**
 * Reemplaza users.role: el rol deja de ser un valor único global y pasa a
 * ser una relación por tenant. Un mismo usuario puede tener varios roles en
 * el mismo tenant (ej. client + promoter) y roles distintos en tenants
 * distintos.
 */
@Index('UQ_user_tenant_role', ['user', 'tenant', 'role'], {
  unique: true,
  where: 'deleted_at IS NULL',
})
@Entity('user_tenant_roles')
export class UserTenantRole {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ManyToOne(() => Tenant, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  @ManyToOne(() => Role, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'role_id' })
  role: Role;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date | null;
}
