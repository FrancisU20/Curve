import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { PaymentMethod } from './payment-method.entity';

// Solo tiene sentido para PaymentMethodType.TRANSFER — separado del
// catálogo porque el resto de tipos siempre dejaba estas columnas en NULL.
@Entity('payment_method_bank_details')
export class PaymentMethodBankDetails {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @OneToOne(() => PaymentMethod, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'payment_method_id' })
  paymentMethod: PaymentMethod;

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
}
