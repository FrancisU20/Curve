import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { PaymentMethodStatus } from 'src/common/constants/status.enum';

@Entity('payment_methods') // Nombre de la tabla en la base de datos
export class PaymentMethod {
  @PrimaryGeneratedColumn('uuid') // ID único generado automáticamente como UUID
  id: string;

  @Column({
    type: 'enum',
    enum: ['Transferencia', 'Tarjeta de Crédito', 'Efectivo'], // Opciones en español
    name: 'payment_type',
  }) // Tipo de pago
  paymentType: 'Transferencia' | 'Tarjeta de Crédito' | 'Efectivo';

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
}
