import 'dotenv/config';
import { DataSource } from 'typeorm';

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl:
    process.env.NODE_ENV === 'production'
      ? true
      : { rejectUnauthorized: false },
  entities: ['src/**/*.entity.ts'],
  // El patrón excluye migration-naming.spec.ts (no empieza con el timestamp
  // de 13 dígitos que exige esa misma spec) — sin esto, el CLI de TypeORM
  // intenta cargarlo como migración y falla con "describe is not defined".
  migrations: ['src/database/migrations/[0-9]*.ts'],
});
