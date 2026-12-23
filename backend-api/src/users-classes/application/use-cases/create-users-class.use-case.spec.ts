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
import { CreateUsersClassUseCase } from './create-users-class.use-case';

describe('CreateUsersClassUseCase', () => {
  const request = { userId: 'user-1', classId: 'class-1' };
  const reformer = { id: 'reformer' };
  const reformerCredit = {
    id: 'credit-1',
    exerciseType: reformer,
    allocatedClasses: 8,
    scheduledClasses: 2,
  };
  const sharedCredit = { ...reformerCredit, id: 'shared', exerciseType: null };
  const otherCredit = {
    ...reformerCredit,
    id: 'credit-2',
    exerciseType: { id: 'mat' },
  };
  const bookableClass = {
    id: request.classId,
    availableClasses: 3,
    classDate: '2999-01-01',
    schedule: {
      startHour: '10:00',
      exerciseType: reformer,
      branch: { tenant: { id: 'tenant-1', timezone: 'America/Guayaquil' } },
    },
  };

  const arrange = ({
    storedClass = bookableClass as object | null,
    plan = { id: 'plan-1' } as object | null,
    credits = [reformerCredit] as object[],
    activeBooking = null as object | null,
  }) => {
    const classes = {
      findOne: jest.fn().mockResolvedValue(storedClass),
      decrement: jest.fn(),
    };
    const plans = {
      findOne: jest.fn().mockResolvedValue(plan),
      update: jest.fn(),
    };
    const consumption = {
      find: jest
        .fn()
        .mockResolvedValue(credits.map((credit) => ({ ...credit }))),
      update: jest.fn(),
    };
    const bookings = {
      findOne: jest.fn().mockResolvedValue(activeBooking),
      create: jest.fn((booking: object) => booking),
      save: jest.fn((booking: object) =>
        Promise.resolve({ id: 'booking-1', ...booking }),
      ),
    };
    const repositories = new Map<unknown, unknown>([
      [Class, classes],
      [UsersPlan, plans],
      [UsersPlanTypeConsumption, consumption],
      [UserClass, bookings],
    ]);
    const manager = {
      getRepository: (entity: unknown) => repositories.get(entity),
    };
    const useCase = new CreateUsersClassUseCase(
      Object.assign({} as DataSource, {
        transaction: (work: (entityManager: unknown) => Promise<string>) =>
          work(manager),
      }),
      Object.assign({} as UsersClassRepositoryPort, {
        findByIdWithRelations: jest.fn((id: string) => Promise.resolve({ id })),
      }),
    );
    return { useCase, classes, plans, consumption, bookings };
  };

  it.each([
    ['ownType', [otherCredit, sharedCredit, reformerCredit], 'credit-1'],
    ['sharedPool', [otherCredit, sharedCredit], 'shared'],
  ])(
    'execute_%sCredit_booksAndConsumesOneSeatAndOneCredit',
    async (_case, credits, consumedId) => {
      const { useCase, classes, plans, consumption, bookings } = arrange({
        credits,
      });

      const booking = await useCase.execute(request);

      expect(booking).toMatchObject({
        statusCode: 201,
        data: { id: 'booking-1' },
      });
      expect(bookings.save).toHaveBeenCalledWith({
        user: { id: request.userId },
        class: { id: request.classId },
        usersPlan: { id: 'plan-1' },
        status: UserClassStatus.SCHEDULED,
      });
      expect(classes.decrement).toHaveBeenCalledWith(
        { id: request.classId },
        'availableClasses',
        1,
      );
      expect(consumption.update).toHaveBeenCalledTimes(1);
      expect(consumption.update).toHaveBeenCalledWith(consumedId, {
        scheduledClasses: 3,
      });
      expect(plans.update).not.toHaveBeenCalled();
      expect(classes.findOne).toHaveBeenCalledWith({
        where: { id: request.classId },
        lock: { mode: 'pessimistic_write' },
      });
      expect(plans.findOne).toHaveBeenCalledWith({
        where: {
          user: { id: request.userId },
          status: UserPlanStatus.ACTIVE,
          tenant: { id: 'tenant-1' },
        },
        lock: { mode: 'pessimistic_write' },
      });
    },
  );

  it.each([
    ['everyCreditUsed', { ...otherCredit, scheduledClasses: 8 }, 1],
    ['otherCreditLeft', otherCredit, 0],
  ])(
    'execute_lastCreditOfTypeWith_%s_completesPlanOnlyWhenExhausted',
    async (_case, remainingCredit, completions) => {
      const { useCase, plans } = arrange({
        credits: [
          { ...reformerCredit, scheduledClasses: 7 },
          { ...remainingCredit },
        ],
      });

      await useCase.execute(request);

      expect(plans.update.mock.calls).toEqual(
        Array(completions).fill([
          'plan-1',
          { status: UserPlanStatus.COMPLETED },
        ]),
      );
    },
  );

  const exhausted = { ...reformerCredit, scheduledClasses: 8 };
  it.each([
    ['missingClass', { storedClass: null }, 'No hay cupos disponibles'],
    [
      'fullClass',
      { storedClass: { ...bookableClass, availableClasses: 0 } },
      'No hay cupos disponibles',
    ],
    [
      'pastClass',
      { storedClass: { ...bookableClass, classDate: '2020-01-01' } },
      'más de 2 horas',
    ],
    ['noActivePlan', { plan: null }, 'No tienes un plan activo'],
    ['uncoveredType', { credits: [otherCredit] }, 'no cubre este tipo'],
    [
      'exhaustedCredit',
      { credits: [exhausted], activeBooking: {} },
      'alcanzaste el límite',
    ],
    ['repeatedBooking', { activeBooking: {} }, 'Ya tienes una reserva activa'],
  ])('execute_%s_rejectsWithoutWriting', async (_case, state, message) => {
    const { useCase, classes, plans, consumption, bookings } = arrange(state);

    await expect(useCase.execute(request)).rejects.toMatchObject({
      status: 400,
      message: expect.stringContaining(message),
    });

    [
      bookings.save,
      classes.decrement,
      consumption.update,
      plans.update,
    ].forEach((write) => expect(write).not.toHaveBeenCalled());
  });

  it('execute_databaseError_answersWithFriendlyMessage', async () => {
    const { useCase, bookings } = arrange({});
    jest.spyOn(console, 'error').mockImplementationOnce(() => undefined);
    bookings.save.mockRejectedValue(new Error('connection lost'));

    await expect(useCase.execute(request)).rejects.toMatchObject({
      status: 400,
      message: 'No se pudo reservar la clase. Intenta de nuevo.',
    });
  });
});
