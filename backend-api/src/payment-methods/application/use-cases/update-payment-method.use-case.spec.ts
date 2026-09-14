import { UpdatePaymentMethodUseCase } from './update-payment-method.use-case';
import { PaymentMethodRepositoryPort } from '../../domain/ports/payment-method.repository.port';
import { PaymentMethod } from '../../entities/payment-method.entity';
import {
  PaymentMethodStatus,
  PaymentMethodType,
} from 'src/common/constants/status.enum';

const EXISTING: PaymentMethod = {
  id: 'pm-1',
  typeCode: PaymentMethodType.TRANSFER,
  status: PaymentMethodStatus.ACTIVE,
  bankDetails: {
    id: 'bd-1',
    bankName: 'Produbanco',
    accountNumber: '123',
    accountHolder: 'Curve',
    taxId: '999',
    instructions: 'old',
  },
} as unknown as PaymentMethod;

function buildUseCase() {
  const repository: Partial<jest.Mocked<PaymentMethodRepositoryPort>> = {
    findById: jest.fn().mockResolvedValue(EXISTING),
    update: jest
      .fn()
      .mockImplementation((pm, changes) =>
        Promise.resolve({ ...pm, ...changes }),
      ),
  };
  return {
    useCase: new UpdatePaymentMethodUseCase(
      repository as PaymentMethodRepositoryPort,
    ),
    repository,
  };
}

describe('UpdatePaymentMethodUseCase — merge de bankDetails', () => {
  it('preserva el id y los campos no enviados al actualizar solo uno', async () => {
    const { useCase, repository } = buildUseCase();

    await useCase.execute('pm-1', {
      bankDetails: { instructions: 'new instructions' },
    } as any);

    const [, changes] = (repository.update as jest.Mock).mock.calls[0];
    expect(changes.bankDetails).toEqual({
      id: 'bd-1',
      bankName: 'Produbanco',
      accountNumber: '123',
      accountHolder: 'Curve',
      taxId: '999',
      instructions: 'new instructions',
    });
  });

  it('no toca bankDetails cuando el update no lo incluye', async () => {
    const { useCase, repository } = buildUseCase();

    await useCase.execute('pm-1', {
      status: PaymentMethodStatus.INACTIVE,
    } as any);

    const [, changes] = (repository.update as jest.Mock).mock.calls[0];
    expect(changes.bankDetails).toBeUndefined();
  });
});
