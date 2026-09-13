import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Tenant } from 'src/tenants/entities/tenant.entity';

@Entity('file_assets') // Especifica el nombre de la tabla
export class FileAsset {
  @PrimaryGeneratedColumn('uuid') // ID generado como UUID
  id: string;

  @ManyToOne(() => Tenant, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tenant_id' })
  tenant: Tenant;

  @CreateDateColumn({ name: 'created_at' }) // Marca la fecha de creación
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' }) // Marca la última fecha de actualización
  updatedAt: Date;

  @Column({ type: 'text' }) // Ruta del archivo como URL de longitud variable
  path: string;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date | null;
}
