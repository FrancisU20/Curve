import { BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Class } from 'src/classes/entities/class.entity';
import {
  UserClassStatus,
  UserPlanStatus,
} from 'src/common/constants/status.enum';
import { UsersPlanTypeConsumption } from 'src/users-plans/entities/users-plan-type-consumption.entity';
import { UsersPlan } from 'src/users-plans/entities/users-plan.entity';
import { UsersClassRepositoryPort } from '../../domain/ports/users-class.repository.port';
import { UserClass } from '../../entities/users-class.entity';
import { UpdateUsersClassUseCase } from './update-users-class.use-case';

describe('UpdateUsersClassUseCase', () => {
  const booking = {
    id: 'booking-id',
    status: UserClassStatus.SCHEDULED,
    class: {
      id: 'class-id',
      availableClasses: 3,
      schedule: { exerciseType: { id: 'reformer' } },
    },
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
  const plans = { findOne: jest.fn(), update: jest.fn() };
  const consumption = { find: jest.fn(), update: jest.fn() };
  const repositories = new Map<unknown, unknown>([
    [UserClass, bookings],
    [Class, classes],
    [UsersPlan, plans],
    [UsersPlanTypeConsumption, consumption],
  ]);
  const manager = {
    getRepository: (entity: unknown) => repositories.get(entity),
  };
  const transaction = jest.fn((work: (manager: unknown) => Promise<void>) =>
    work(manager),
  );
  const useCase = new UpdateUsersClassUseCase(
    Object.assign({} as DataSource, { transaction }),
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

      expect(transaction).not.toHaveBeenCalled();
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
    expect(bookings.update).not.toHaveBeenCalled();
  });

  const credit = {
    id: 'credit-1',
    exerciseType: { id: 'reformer' },
    allocatedClasses: 8,
    scheduledClasses: 8,
  };
  const shared = { ...credit, id: 'shared', exerciseType: null };
  const completed = { id: 'plan-id', status: UserPlanStatus.COMPLETED };
  const active = { id: 'plan-id', status: UserPlanStatus.ACTIVE };
  const returned = (id: string) => [[id, { scheduledClasses: 7 }]];
  const reopened = [['plan-id', { status: UserPlanStatus.ACTIVE }]];

  it.each([
    ['ownTypeOfCompletedPlan', completed, [shared, credit], 'credit-1', true],
    ['sharedPoolOfCompletedPlan', completed, [shared], 'shared', true],
    ['ownTypeOfActivePlan', active, [credit], 'credit-1', false],
    [
      'unusedCredit',
      active,
      [{ ...credit, scheduledClasses: 0 }],
      undefined,
      false,
    ],
    ['removedPlan', null, [credit], undefined, false],
  ])(
    'execute_cancellationWith_%s_returnsMatchingCredit',
    async (_case, plan, credits, returnedId, reopens) => {
      joinedQuery.getOne.mockResolvedValueOnce({
        ...booking,
        usersPlan: { id: 'plan-id' },
      });
      plans.findOne.mockResolvedValue(plan);
      consumption.find.mockResolvedValue(
        credits.map((stored) => ({ ...stored })),
      );

      await useCase.execute(booking.id, { status: UserClassStatus.CANCELLED });

      expect(consumption.update.mock.calls).toEqual(
        returnedId ? returned(returnedId) : [],
      );
      expect(plans.update.mock.calls).toEqual(reopens ? reopened : []);
    },
  );
});
