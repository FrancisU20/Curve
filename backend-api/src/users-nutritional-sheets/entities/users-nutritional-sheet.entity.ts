import { User } from 'src/users/entities/user.entity';
import { Tenant } from 'src/tenants/entities/tenant.entity';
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

@Entity('users_nutritional_sheets') // Nombre de la tabla en la base de datos
export class UserNutritionalSheet {
  @PrimaryGeneratedColumn('uuid') // ID único generado automáticamente como UUID
  id: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' }) // Relación con Users
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ManyToOne(() => Tenant, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  // Ficha punto-en-el-tiempo con forma libre (personalInformation,
  // eatingHabits, diseasesInformation, anthropometricData) que define el
  // frontend — no normalizada a columnas porque no hay hoy ninguna
  // necesidad de consultar/reportar por campo individual.
  @Column({
    type: 'jsonb',
    name: 'user_nutritional_data',
    nullable: false,
  })
  userNutritionalData: Record<string, unknown>;

  @CreateDateColumn({ name: 'created_at' }) // Fecha de creación (automática)
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' }) // Fecha de última actualización (automática)
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date | null;
}
