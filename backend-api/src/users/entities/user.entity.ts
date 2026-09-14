import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from 'typeorm';
import { UserStatus } from 'src/common/constants/status.enum';

// Únicos condicionados a deleted_at IS NULL (no en la columna): con borrado
// lógico, un email/cédula/teléfono debe poder reutilizarse una vez que la
// fila original quedó desactivada, cosa que un UNIQUE de columna nunca
// libera.
@Index('UQ_users_email_active', ['email'], {
  unique: true,
  where: 'deleted_at IS NULL',
})
@Index('UQ_users_dni_number_active', ['dniNumber'], {
  unique: true,
  where: 'deleted_at IS NULL',
})
@Index('UQ_users_phone_active', ['phone'], {
  unique: true,
  where: 'deleted_at IS NULL',
})
@Entity('users') // Especifica el nombre de la tabla
export class User {
  @PrimaryGeneratedColumn('uuid') // ID generado como UUID
  id: string;

  @Column({ name: 'dni_number', type: 'varchar', length: 50 })
  dniNumber: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 100 })
  lastname: string;

  @Column({ type: 'date' })
  birthdate: Date;

  @Column({ type: 'varchar', length: 20 })
  phone: string;

  @Column({ type: 'varchar', length: 1 })
  gender: string;

  @Column({ type: 'text', nullable: true }) // Nullable para permitir valores opcionales
  photo: string;

  @Column({ type: 'varchar', length: 255 })
  email: string;

  @Column({
    type: 'enum',
    enum: UserStatus,
    default: UserStatus.ACTIVE,
  })
  status: UserStatus;

  // Sucursal que la clienta eligió como activa en el switcher de la app.
  // Columna suelta (no relation TypeORM) para no arrastrar BranchesModule
  // dentro de UsersModule; la integridad referencial la da la FK real en la
  // migración (ON DELETE SET NULL).
  @Column({ name: 'active_branch_id', type: 'uuid', nullable: true })
  activeBranchId: string | null;

  @CreateDateColumn({ name: 'created_at' }) // Marca la fecha de creación
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' }) // Marca la última fecha de actualización
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date | null;
}
