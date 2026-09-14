import { Plan } from 'src/plans/entities/plan.entity';
import { User } from 'src/users/entities/user.entity';
import { Tenant } from 'src/tenants/entities/tenant.entity';
import {
  UserPlanStatus,
  UserPlanOrigin,
} from 'src/common/constants/status.enum';
import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Index,
} from 'typeorm';
import { UsersPlanTypeConsumption } from './users-plan-type-consumption.entity';

// Un plan activo por (clienta, tenant) — no global: puede tener un plan
// activo en Curve y otro en un tenant distinto a la vez.
@Index('UQ_one_active_plan_per_user_tenant', ['user', 'tenant'], {
  unique: true,
  where: `status = '${UserPlanStatus.ACTIVE}' AND deleted_at IS NULL`,
})
@Entity('users_plans')
export class UsersPlan {
  @PrimaryGeneratedColumn('uuid') // ID único generado automáticamente como UUID
  id: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' }) // Relación con la tabla Users
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ManyToOne(() => Plan, { nullable: false, onDelete: 'CASCADE' }) // Relación con la tabla Plans
  @JoinColumn({ name: 'plan_id' })
  plan: Plan;

  // Denormalizado desde plan.tenant al crear: permite el índice único
  // (user, tenant) sin depender de un join para hacerlo cumplir en BD.
  @ManyToOne(() => Tenant, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  @Column({ type: 'date', name: 'plan_start', nullable: false }) // Fecha de inicio del plan
  planStart: Date;

  @Column({ type: 'date', name: 'plan_end', nullable: false }) // Fecha de fin del plan
  planEnd: Date;

  @Column({
    type: 'char',
    length: 1,
    name: 'status',
    comment: 'A (Active), I (Inactive), C (Completed)',
    default: UserPlanStatus.INACTIVE,
  })
  status: UserPlanStatus;

  @Column({
    type: 'varchar',
    length: 20,
    default: UserPlanOrigin.PAID,
    comment: 'PAID: venta real. COMPLIMENTARY: regalo, no cuenta en ingresos.',
  })
  origin: UserPlanOrigin;

  // Quién autorizó un plan COMPLIMENTARY (normalmente un admin del tenant).
  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'granted_by_user_id' })
  grantedBy: User | null;

  // Nullable: solo obligatorio para origin=PAID (se valida en el caso de
  // uso, no aquí — un plan regalado no tiene comprobante real).
  @Column({
    type: 'varchar',
    name: 'payment_photo',
    length: 255,
    nullable: true,
  })
  paymentPhoto: string | null;

  @OneToMany(() => UsersPlanTypeConsumption, (row) => row.usersPlan, {
    cascade: true,
  })
  consumption: UsersPlanTypeConsumption[];

  @CreateDateColumn({ name: 'created_at' }) // Fecha de creación (automática)
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' }) // Fecha de última actualización (automática)
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date | null;
}
