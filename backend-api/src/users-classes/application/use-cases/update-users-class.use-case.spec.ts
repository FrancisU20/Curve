import { BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Class } from 'src/classes/entities/class.entity';
import { UserClassStatus } from 'src/common/constants/status.enum';
import { UsersClassRepositoryPort } from '../../domain/ports/users-class.repository.port';
import { UserClass } from '../../entities/users-class.entity';
import { UpdateUsersClassUseCase } from './update-users-class.use-case';

describe('UpdateUsersClassUseCase', () => {
  const booking = {
    id: 'booking-id',
    status: UserClassStatus.SCHEDULED,
    class: { id: 'class-id', availableClasses: 3 },
    usersPlan: null,
  };
  const joinedQuery = {
    innerJoinAndSelect: jest.fn().mockReturnThis(),
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getOne: jest.fn().mockResolvedValue(booking),
  };
  const bookings = {
    findOne: jest.fn().mockResolvedValue(booking),
    createQueryBuilder: jest.fn().mockReturnValue(joinedQuery),
    update: jest.fn(),
  };
  const classes = { increment: jest.fn(), update: jest.fn() };
  const repositories = new Map<unknown, unknown>([
    [UserClass, bookings],
    [Class, classes],
  ]);
  const queryRunner = {
    connect: jest.fn(),
    startTransaction: jest.fn(),
    commitTransaction: jest.fn(),
    rollbackTransaction: jest.fn(),
    release: jest.fn(),
    manager: { getRepository: (entity: unknown) => repositories.get(entity) },
  };
  const createQueryRunner = jest.fn().mockReturnValue(queryRunner);
  const useCase = new UpdateUsersClassUseCase(
    Object.assign({} as DataSource, { createQueryRunner }),
    Object.assign({} as UsersClassRepositoryPort, {
      findByIdWithRelations: jest.fn().mockResolvedValue(booking),
    }),
  );

  beforeEach(() => jest.clearAllMocks());

  it.each([UserClassStatus.SCHEDULED, UserClassStatus.COMPLETED, undefined])(
    'execute_status%s_rejectsWithoutOpeningTransaction',
    async (status) => {
      await expect(useCase.execute(booking.id, { status })).rejects.toThrow(
        BadRequestException,
      );

      expect(createQueryRunner).not.toHaveBeenCalled();
    },
  );

  it('execute_cancellation_releasesSeatAtomicallyAndStoresOnlyStatus', async () => {
    const request = {
      status: UserClassStatus.CANCELLED,
      user: { id: 'another-user' },
    };

    await useCase.execute(booking.id, request);

    expect(classes.increment).toHaveBeenCalledWith(
      { id: booking.class.id },
      'availableClasses',
      1,
    );
    expect(bookings.update).toHaveBeenCalledWith(booking.id, {
      status: UserClassStatus.CANCELLED,
    });
    expect(queryRunner.commitTransaction).toHaveBeenCalled();
  });

  it('execute_alreadyCancelledBooking_keepsSeatCount', async () => {
    joinedQuery.getOne.mockResolvedValueOnce({
      ...booking,
      status: UserClassStatus.CANCELLED,
    });

    await expect(
      useCase.execute(booking.id, { status: UserClassStatus.CANCELLED }),
    ).rejects.toThrow('Solo se pueden cancelar clases con estado activo.');

    expect(classes.increment).not.toHaveBeenCalled();
    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
  });
});
