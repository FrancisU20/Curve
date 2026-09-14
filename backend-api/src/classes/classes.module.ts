import { Module } from '@nestjs/common';
import { ClassesService } from './classes.service';
import { ClassesController } from './classes.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenantContextService } from 'src/auth/tenant-context.service';
import { Class } from './entities/class.entity';
import { CLASS_REPOSITORY } from './domain/ports/class.repository.port';
import { ClassTypeOrmRepository } from './infrastructure/persistence/class.typeorm-repository';
import {
  CreateClassUseCase,
  FindAllClassesUseCase,
  FindClassUseCase,
  RemoveClassUseCase,
  UpdateClassUseCase,
} from './application/use-cases';

@Module({
  imports: [TypeOrmModule.forFeature([Class])],
  controllers: [ClassesController],
  providers: [
    ClassesService,
    CreateClassUseCase,
    FindAllClassesUseCase,
    FindClassUseCase,
    UpdateClassUseCase,
    RemoveClassUseCase,
    TenantContextService,
    {
      provide: CLASS_REPOSITORY,
      useClass: ClassTypeOrmRepository,
    },
  ],
})
export class ClassesModule {}
