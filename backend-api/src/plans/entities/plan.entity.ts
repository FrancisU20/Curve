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
import { Tenant } from 'src/tenants/entities/tenant.entity';
import { ActiveStatus } from 'src/common/constants/status.enum';
import { PlanTypeAllocation } from './plan-type-allocation.entity';

@Index('UQ_plans_tenant_name', ['tenant', 'name'], {
  unique: true,
  where: 'deleted_at IS NULL',
})
@Entity('plans') // Nombre de la tabla en la base de datos
export class Plan {
  @PrimaryGeneratedColumn('uuid') // ID único generado automáticamente como UUID
  id: string;

  @ManyToOne(() => Tenant, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  @CreateDateColumn({ name: 'created_at' }) // Fecha de creación (automática)
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' }) // Fecha de última actualización (automática)
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date | null;

  @Column({ type: 'varchar', length: 255 }) // Nombre del plan
  name: string;

  @Column({ type: 'text', nullable: true }) // Descripción del plan
  description: string;

  @Column({ type: 'decimal', precision: 10, scale: 2, name: 'base_price' }) // Precio base del plan
  basePrice: number;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    name: 'price_per_class',
    nullable: true,
  }) // Precio por clase
  pricePerClass: number;

  @Column({ type: 'char', length: 3, default: 'USD' }) // Moneda de base_price/price_per_class (ISO 4217)
  currency: string;

  @Column({ type: 'int', name: 'classes_validity_period', nullable: true }) // Periodo de validez en días
  classesValidityPeriod: number;

  @Column({
    type: 'char',
    length: 1,
    comment: 'A (Active), I (Inactive)',
    default: ActiveStatus.ACTIVE,
  })
  status: ActiveStatus;

  // Cupos por tipo de ejercicio; reemplaza el classesCount único de antes.
  // 1 fila = plan de un solo tipo, 2+ filas = plan mix.
  @OneToMany(() => PlanTypeAllocation, (allocation) => allocation.plan, {
    cascade: true,
  })
  allocations: PlanTypeAllocation[];
}
