import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  ManyToOne,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import {
  PaymentMethodStatus,
  PaymentMethodType,
} from 'src/common/constants/status.enum';
import { Tenant } from 'src/tenants/entities/tenant.entity';
import { PaymentMethodBankDetails } from './payment-method-bank-details.entity';

@Entity('payment_methods') // Nombre de la tabla en la base de datos
export class PaymentMethod {
  @PrimaryGeneratedColumn('uuid') // ID único generado automáticamente como UUID
  id: string;

  @ManyToOne(() => Tenant, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  // Código estable — reemplaza payment_type, que guardaba la etiqueta en
  // español como valor (mezclaba dato con presentación).
  @Column({
    type: 'enum',
    enum: PaymentMethodType,
    name: 'type_code',
  })
  typeCode: PaymentMethodType;

  // Datos reales de cobro; solo tienen sentido para TRANSFER — separados en
  // su propia tabla en vez de dejarlos NULL en el resto de tipos.
  @OneToOne(
    () => PaymentMethodBankDetails,
    (details) => details.paymentMethod,
    {
      cascade: true,
      nullable: true,
    },
  )
  bankDetails: PaymentMethodBankDetails | null;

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
