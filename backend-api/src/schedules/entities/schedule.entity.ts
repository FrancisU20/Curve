import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('schedules') // Nombre de la tabla en la base de datos
export class Schedule {
  @PrimaryGeneratedColumn('uuid') // ID único generado automáticamente como UUID
  id: string;

  @Column({
    type: 'char',
    length: 1,
    name: 'day_category', // Usamos un nombre más claro
    comment: 'Day category: H for holiday, W for weekday, and S for weekend',
  }) // Categoría del día (feriado, laborable, fin de semana)
  dayCategory: 'H' | 'W' | 'S'; // Se permiten solo estas opciones

  @Column({ type: 'time', name: 'start_hour' }) // Hora de inicio
  startHour: string;

  @Column({ type: 'time', name: 'end_hour' }) // Hora de fin
  endHour: string;

  @CreateDateColumn({ name: 'created_at' }) // Fecha de creación (automática)
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' }) // Fecha de última actualización (automática)
  updatedAt: Date;
}
