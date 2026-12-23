import { Repository } from 'typeorm';
import {
  UserPlanOrigin,
  UserPlanStatus,
} from 'src/common/constants/status.enum';
import { CreateUsersPlanDto } from '../../dto/create-users-plan.dto';
import { UsersPlan } from '../../entities/users-plan.entity';
import { UsersPlanTypeOrmRepository } from '../../infrastructure/persistence/users-plan.typeorm-repository';
import { CreateUsersPlanUseCase } from './create-users-plan.use-case';
import { UpdateUsersPlanUseCase } from './update-users-plan.use-case';

describe('Users plan assignment', () => {
  const tenant = { id: 'tenant-1' };
  const catalogPlan = {
    id: 'plan-1',
    tenant,
    classesValidityPeriod: 30,
    allocations: [
      { exerciseType: { id: 'reformer' }, classesCount: 8 },
      { exerciseType: null, classesCount: 4 },
    ],
  };
  const storedPlan = {
    id: 'users-plan-1',
    user: { id: 'user-1' },
    plan: { id: 'plan-1' },
    tenant,
    status: UserPlanStatus.INACTIVE,
    paymentPhoto: 'stored.jpg',
  };
  const request = Object.assign({} as CreateUsersPlanDto, {
    userId: 'user-1',
    planId: 'plan-1',
    paymentPhoto: 'receipt.jpg',
  });
  const creditsOf = (usersPlanId: string) => [
    {
      usersPlan: { id: usersPlanId },
      exerciseType: { id: 'reformer' },
      allocatedClasses: 8,
      scheduledClasses: 0,
    },
    {
      usersPlan: { id: usersPlanId },
      exerciseType: null,
      allocatedClasses: 4,
      scheduledClasses: 0,
    },
  ];

  const arrange = ({
    plan = catalogPlan as object | null,
    user = { id: 'user-1' } as object | null,
    stored = storedPlan as object | null,
    openPlans = {} as Partial<Record<UserPlanStatus, object>>,
  }) => {
    const usersPlans = {
      findOne: jest.fn(({ where }: { where: { status?: UserPlanStatus } }) =>
        Promise.resolve(
          where.status ? (openPlans[where.status] ?? null) : stored,
        ),
      ),
      create: jest.fn((usersPlan: object) => usersPlan),
      save: jest.fn((usersPlan: object) =>
        Promise.resolve({
          id: 'users-plan-1',
          paymentPhoto: null,
          ...usersPlan,
        }),
      ),
    };
    const credits = {
      create: jest.fn((credit: object) => credit),
      save: jest.fn((rows: object[]) => Promise.resolve(rows)),
      delete: jest.fn(),
    };
    const transactional = {
      getRepository: (entity: unknown) =>
        entity === UsersPlan ? usersPlans : credits,
    };
    const manager = {
      findOne: (entity: { name: string }) =>
        Promise.resolve(entity.name === 'Plan' ? plan : user),
      transaction: (work: (inner: unknown) => Promise<unknown>) =>
        work(transactional),
    };
    const repository = new UsersPlanTypeOrmRepository(
      Object.assign({} as Repository<UsersPlan>, {
        manager,
        findOne: usersPlans.findOne,
      }),
    );
    return {
      create: new CreateUsersPlanUseCase(repository),
      update: new UpdateUsersPlanUseCase(repository),
      usersPlans,
      credits,
    };
  };

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-05-01T15:00:00Z') });
    jest.spyOn(console, 'error').mockImplementation();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('create_validRequest_savesPlanWithItsCredits', async () => {
    const { create, usersPlans, credits } = arrange({});

    const created = await create.execute(request);

    expect(created).toMatchObject({ statusCode: 201, data: storedPlan });
    expect(usersPlans.save).toHaveBeenCalledWith({
      user: { id: 'user-1' },
      plan: catalogPlan,
      tenant,
      planStart: new Date('2026-05-01T15:00:00Z'),
      planEnd: new Date('2026-05-31T15:00:00Z'),
      paymentPhoto: 'receipt.jpg',
      origin: UserPlanOrigin.PAID,
      grantedBy: null,
    });
    expect(credits.save).toHaveBeenCalledWith(creditsOf('users-plan-1'));
  });

  it.each([
    ['missingPlan', { plan: null }, {}, 'no existe'],
    [
      'planWithoutTypes',
      { plan: { ...catalogPlan, allocations: [] } },
      {},
      'no tiene tipos de ejercicio',
    ],
    ['paidWithoutReceipt', {}, { paymentPhoto: undefined }, 'comprobante'],
    [
      'giftWithoutAuthor',
      {},
      { origin: UserPlanOrigin.COMPLIMENTARY },
      'quién lo autorizó',
    ],
    ['activePlan', { openPlans: { A: {} } }, {}, 'ya tiene un plan activo'],
    ['pendingPlan', { openPlans: { I: {} } }, {}, 'en proceso de activación'],
    ['missingUser', { user: null }, {}, 'El usuario no existe'],
  ])(
    'create_%s_rejectsWithoutWriting',
    async (_case, state, changes, message) => {
      const { create, usersPlans, credits } = arrange(state);

      await expect(
        create.execute({ ...request, ...changes }),
      ).rejects.toMatchObject({
        status: 400,
        message: expect.stringContaining(message),
      });

      expect(usersPlans.save).not.toHaveBeenCalled();
      expect(credits.save).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['UQ_one_active_plan_per_user_tenant', 400, 'ya tiene un plan activo'],
    ['UQ_one_pending_plan_per_user_tenant', 400, 'en proceso de activación'],
    ['other', 500, 'Hubo un error al crear'],
  ])(
    'create_violationOf_%s_answersWithItsMessage',
    async (constraint, status, message) => {
      const { create, usersPlans } = arrange({});
      usersPlans.save.mockRejectedValue({ code: '23505', constraint });

      await expect(create.execute(request)).rejects.toMatchObject({
        status,
        message: expect.stringContaining(message),
      });
    },
  );

  it('update_samePlan_changesOnlyRequestedFields', async () => {
    const { update, usersPlans, credits } = arrange({});

    const updated = await update.execute('users-plan-1', {
      planId: 'plan-1',
      status: UserPlanStatus.ACTIVE,
      paymentPhoto: 'ignored.jpg',
    });

    expect(updated).toMatchObject({
      statusCode: 200,
      message: expect.stringContaining('ahora está activo'),
      data: { ...storedPlan, status: UserPlanStatus.ACTIVE },
    });
    expect(usersPlans.save).toHaveBeenCalledWith({
      id: storedPlan.id,
      status: UserPlanStatus.ACTIVE,
      updatedAt: new Date(),
    });
    expect(credits.delete).not.toHaveBeenCalled();
    expect(credits.save).not.toHaveBeenCalled();
  });

  it('update_differentPlan_replacesCredits', async () => {
    const { update, usersPlans, credits } = arrange({
      plan: { ...catalogPlan, id: 'plan-2' },
    });

    await update.execute('users-plan-1', { planId: 'plan-2' });

    expect(usersPlans.save).toHaveBeenCalledWith(
      expect.objectContaining({
        plan: expect.objectContaining({ id: 'plan-2' }),
      }),
    );
    expect(credits.delete).toHaveBeenCalledWith({
      usersPlan: { id: 'users-plan-1' },
    });
    expect(credits.save).toHaveBeenCalledWith(creditsOf('users-plan-1'));
    expect(credits.delete.mock.invocationCallOrder[0]).toBeLessThan(
      credits.save.mock.invocationCallOrder[0],
    );
  });

  it.each([
    ['missingUsersPlan', { stored: null }, {}, 404, 'no existe'],
    [
      'otherActivePlan',
      { openPlans: { A: { id: 'other' } } },
      { status: UserPlanStatus.ACTIVE },
      400,
      'ya tiene un plan activo',
    ],
    [
      'invertedDates',
      {},
      { planStart: new Date('2026-06-02'), planEnd: new Date('2026-06-01') },
      400,
      'no puede ser mayor',
    ],
    ['missingPlan', { plan: null }, { planId: 'plan-2' }, 400, 'no existe'],
    [
      'planWithoutTypes',
      { plan: { id: 'plan-2', allocations: [] } },
      { planId: 'plan-2' },
      400,
      'no tiene tipos de ejercicio',
    ],
  ])(
    'update_%s_rejectsWithoutWriting',
    async (_case, state, changes, status, message) => {
      const { update, usersPlans, credits } = arrange(state);

      await expect(
        update.execute('users-plan-1', changes),
      ).rejects.toMatchObject({
        status,
        message: expect.stringContaining(message),
      });

      expect(usersPlans.save).not.toHaveBeenCalled();
      expect(credits.delete).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['UQ_one_active_plan_per_user_tenant', 400, 'ya tiene un plan activo'],
    ['other', 500, 'Hubo un error al actualizar'],
  ])(
    'update_violationOf_%s_answersWithItsMessage',
    async (constraint, status, message) => {
      const { update, usersPlans } = arrange({});
      usersPlans.save.mockRejectedValue({ code: '23505', constraint });

      await expect(
        update.execute('users-plan-1', { status: UserPlanStatus.ACTIVE }),
      ).rejects.toMatchObject({
        status,
        message: expect.stringContaining(message),
      });
    },
  );
});
