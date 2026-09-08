import { Module } from '@nestjs/common';
import { PaymentMethodsService } from './payment-methods.service';
import { PaymentMethodsController } from './payment-methods.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenantContextService } from 'src/auth/tenant-context.service';
import { PaymentMethod } from './entities/payment-method.entity';
import {
  CreatePaymentMethodUseCase,
  FindAllPaymentMethodsUseCase,
  FindPaymentMethodUseCase,
  RemovePaymentMethodUseCase,
  UpdatePaymentMethodUseCase,
} from './application/use-cases';
import { PAYMENT_METHOD_REPOSITORY } from './domain/ports/payment-method.repository.port';
import { PaymentMethodTypeOrmRepository } from './infrastructure/persistence/payment-method.typeorm-repository';

@Module({
  imports: [TypeOrmModule.forFeature([PaymentMethod])],
  controllers: [PaymentMethodsController],
  providers: [
    PaymentMethodsService,
    CreatePaymentMethodUseCase,
    FindAllPaymentMethodsUseCase,
    FindPaymentMethodUseCase,
    UpdatePaymentMethodUseCase,
    RemovePaymentMethodUseCase,
    TenantContextService,
    {
      provide: PAYMENT_METHOD_REPOSITORY,
      useClass: PaymentMethodTypeOrmRepository,
    },
  ],
})
export class PaymentMethodsModule {}
