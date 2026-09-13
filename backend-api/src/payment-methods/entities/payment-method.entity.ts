import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { PaymentMethodStatus } from 'src/common/constants/status.enum';
import { Tenant } from 'src/tenants/entities/tenant.entity';

@Entity('payment_methods') // Nombre de la tabla en la base de datos
export class PaymentMethod {
  @PrimaryGeneratedColumn('uuid') // ID único generado automáticamente como UUID
  id: string;

  @ManyToOne(() => Tenant, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  @Column({
    type: 'enum',
    enum: ['Transferencia', 'Tarjeta de Crédito', 'Efectivo'], // Opciones en español
    name: 'payment_type',
  }) // Tipo de pago
  paymentType: 'Transferencia' | 'Tarjeta de Crédito' | 'Efectivo';

  // Datos reales de cobro (antes vivían como texto estático en el
  // frontend, sin ningún respaldo en base de datos). Solo tienen sentido
  // para 'Transferencia'; el resto de tipos los deja en null.
  @Column({ type: 'varchar', length: 100, name: 'bank_name', nullable: true })
  bankName: string | null;

  @Column({
    type: 'varchar',
    length: 50,
    name: 'account_number',
    nullable: true,
  })
  accountNumber: string | null;

  @Column({
    type: 'varchar',
    length: 150,
    name: 'account_holder',
    nullable: true,
  })
  accountHolder: string | null;

  @Column({ type: 'varchar', length: 50, name: 'tax_id', nullable: true })
  taxId: string | null;

  @Column({ type: 'text', name: 'instructions', nullable: true })
  instructions: string | null;

  @CreateDateColumn({ name: 'created_at' }) // Fecha de creación (automática)
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' }) // Fecha de última actualización (automática)
  updatedAt: Date;

  @Column({
    type: 'enum',
    enum: PaymentMethodStatus,
    name: 'status',
  })
  status: PaymentMethodStatus;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date | null;
}
