import { Repository } from 'typeorm';
import { Plan } from '../../entities/plan.entity';
import { PlanTypeOrmRepository } from '../../infrastructure/persistence/plan.typeorm-repository';
import { CreatePlanUseCase } from './create-plan.use-case';
import { UpdatePlanUseCase } from './update-plan.use-case';

describe('Plan catalog', () => {
  const stored = { id: 'plan-1', name: 'Previous', tenant: { id: 'tenant-1' } };
  const typeAllocations = [
    { exerciseTypeId: 'reformer', classesCount: 8 },
    { exerciseTypeId: 'mat', classesCount: 2 },
  ];
  const request = {
    tenantId: 'tenant-1',
    name: 'Mix',
    basePrice: 60,
    typeAllocations,
  };
  const savedAllocations = [
    {
      plan: { id: 'plan-1' },
      exerciseType: { id: 'reformer' },
      classesCount: 8,
    },
    { plan: { id: 'plan-1' }, exerciseType: { id: 'mat' }, classesCount: 2 },
  ];

  const arrange = (existing: object | null = stored) => {
    const plans = {
      findOne: jest.fn().mockResolvedValue(existing),
      create: jest.fn((plan: object) => plan),
      save: jest.fn((plan: object) =>
        Promise.resolve({ id: 'plan-1', ...plan }),
      ),
    };
    const allocations = {
      create: jest.fn((allocation: object) => allocation),
      save: jest.fn((rows: object[]) => Promise.resolve(rows)),
      delete: jest.fn(),
    };
    const transactional = {
      getRepository: (entity: unknown) =>
        entity === Plan ? plans : allocations,
    };
    const manager = {
      transaction: (work: (inner: unknown) => Promise<unknown>) =>
        work(transactional),
    };
    const repository = new PlanTypeOrmRepository(
      Object.assign({} as Repository<Plan>, {
        manager,
        findOne: plans.findOne,
      }),
    );
    return {
      create: new CreatePlanUseCase(repository),
      update: new UpdatePlanUseCase(repository),
      plans,
      allocations,
    };
  };

  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('create_validRequest_savesPlanWithItsAllocations', async () => {
    const { create, plans, allocations } = arrange();

    const created = await create.execute(request);

    expect(created).toMatchObject({ statusCode: 201, data: stored });
    expect(plans.save).toHaveBeenCalledWith(
      expect.objectContaining({
        tenant: { id: 'tenant-1' },
        name: 'Mix',
        basePrice: 60,
      }),
    );
    expect(allocations.save).toHaveBeenCalledWith(savedAllocations);
  });

  it('update_withAllocations_replacesThem', async () => {
    const { update, plans, allocations } = arrange();

    const updated = await update.execute('plan-1', {
      name: 'Renamed',
      typeAllocations,
    });

    expect(updated).toMatchObject({ statusCode: 200, data: stored });
    expect(plans.save).toHaveBeenCalledWith({ id: 'plan-1', name: 'Renamed' });
    expect(allocations.delete).toHaveBeenCalledWith({ plan: { id: 'plan-1' } });
    expect(allocations.save).toHaveBeenCalledWith(savedAllocations);
    expect(allocations.delete.mock.invocationCallOrder[0]).toBeLessThan(
      allocations.save.mock.invocationCallOrder[0],
    );
  });

  it('createAndUpdate_databaseError_answerWithFriendlyMessage', async () => {
    const { create, update, plans } = arrange();
    plans.save.mockRejectedValue(new Error('connection lost'));

    await expect(create.execute(request)).rejects.toMatchObject({
      status: 500,
      message: expect.stringContaining('error al crear el plan'),
    });
    await expect(update.execute('plan-1', {})).rejects.toMatchObject({
      status: 500,
      message: expect.stringContaining('error al actualizar el plan'),
    });
  });

  it('update_withoutAllocations_keepsThem', async () => {
    const { update, allocations } = arrange();

    await update.execute('plan-1', { name: 'Renamed' });

    expect(allocations.delete).not.toHaveBeenCalled();
    expect(allocations.save).not.toHaveBeenCalled();
  });

  it('update_missingPlan_answersNotFound', async () => {
    const { update, plans } = arrange(null);

    await expect(update.execute('plan-1', {})).rejects.toMatchObject({
      status: 404,
    });

    expect(plans.save).not.toHaveBeenCalled();
  });

  it('createAndUpdate_sharedPoolMixedWithTypes_rejectWithoutWriting', async () => {
    const { create, update, plans } = arrange();
    const mixed = [{ classesCount: 4 }, ...typeAllocations];

    await expect(
      create.execute({ ...request, typeAllocations: mixed }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      update.execute('plan-1', { typeAllocations: mixed }),
    ).rejects.toMatchObject({ status: 400 });

    expect(plans.save).not.toHaveBeenCalled();
  });
});
