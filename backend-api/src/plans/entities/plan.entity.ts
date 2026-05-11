import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('plans') // Nombre de la tabla en la base de datos
export class Plan {
  @PrimaryGeneratedColumn('uuid') // ID único generado automáticamente como UUID
  id: string;

  @CreateDateColumn({ name: 'created_at' }) // Fecha de creación (automática)
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' }) // Fecha de última actualización (automática)
  updatedAt: Date;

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

  @Column({ type: 'int', name: 'classes_count', nullable: true }) // Número de clases incluidas
  classesCount: number;

  @Column({ type: 'int', name: 'classes_validity_period', nullable: true }) // Periodo de validez en días
  classesValidityPeriod: number;
}
