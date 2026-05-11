import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('file_asset') // Especifica el nombre de la tabla
export class FileAsset {
  @PrimaryGeneratedColumn('uuid') // ID generado como UUID
  id: string;

  @CreateDateColumn({ name: 'created_at' }) // Marca la fecha de creación
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' }) // Marca la última fecha de actualización
  updatedAt: Date;

  @Column({ type: 'text' }) // Ruta del archivo como URL de longitud variable
  path: string;
}
