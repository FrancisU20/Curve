import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';

@Module({
  imports: [
    ConfigModule.forRoot(), // Cargar variables de entorno
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get<string>('DB_HOST'),
        port: configService.get<number>('DB_PORT'),
        username: configService.get<string>('DB_USER'),
        password: configService.get<string>('DB_PASSWORD'),
        database: configService.get<string>('DB_NAME'),
        autoLoadEntities: true,
        synchronize:
          process.env.NODE_ENV !== 'production' &&
          configService.get<string>('DB_SYNCHRONIZE') === 'true',
        migrations: [__dirname + '/migrations/*.{ts,js}'],
        migrationsRun: true,
        ssl:
          process.env.NODE_ENV === 'production'
            ? true
            : { rejectUnauthorized: false },
        extra: {
          max: Number(configService.get<string>('DB_POOL_MAX') ?? 10),
          idleTimeoutMillis: 10000,
          connectionTimeoutMillis: 5000,
        },
      }),
      inject: [ConfigService],
    }),
  ],
})
export class DatabaseModule {}
