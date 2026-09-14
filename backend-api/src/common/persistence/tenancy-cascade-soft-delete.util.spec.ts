import { QueryRunner } from 'typeorm';
import {
  cascadeSoftDeleteBranch,
  cascadeSoftDeleteExerciseType,
  cascadeSoftDeleteTenant,
  cascadeSoftDeleteClassesForSchedules,
} from './tenancy-cascade-soft-delete.util';

function mockQueryRunner(responses: Record<string, unknown[]>): {
  queryRunner: QueryRunner;
  query: jest.Mock;
} {
  const query = jest.fn((sql: string) => {
    const key = Object.keys(responses).find((pattern) => sql.includes(pattern));
    return Promise.resolve(key ? responses[key] : []);
  });
  return { queryRunner: { query } as unknown as QueryRunner, query };
}

describe('tenancy-cascade-soft-delete.util', () => {
  // Regresión: queryRunner.query() para UPDATE...RETURNING no devuelve un
  // shape confiable en todos los entornos (verificado contra dev: local da
  // [rows, affected], el Lambda desplegado no siempre) — por eso cada
  // función hace SELECT primero (siempre plano) y UPDATE...WHERE id = ANY()
  // después, nunca UPDATE...RETURNING.

  it('does nothing when there are no schedules to cascade', async () => {
    const { queryRunner, query } = mockQueryRunner({});
    await cascadeSoftDeleteClassesForSchedules(queryRunner, []);
    expect(query).not.toHaveBeenCalled();
  });

  it('cascades a branch to its branch_exercise_types, schedules and classes', async () => {
    const { queryRunner, query } = mockQueryRunner({
      'SELECT id FROM schedules': [{ id: 'sched-1' }, { id: 'sched-2' }],
    });

    await cascadeSoftDeleteBranch(queryRunner, 'branch-1');

    const statements = query.mock.calls.map(([sql]: [string]) => sql as string);
    expect(statements[0]).toContain('UPDATE branch_exercise_types');
    expect(statements[1]).toContain('SELECT id FROM schedules');
    expect(statements[2]).toContain('UPDATE schedules');
    expect(statements[2]).toContain('id = ANY($1)');
    expect(query.mock.calls[2][1]).toEqual([['sched-1', 'sched-2']]);
    expect(statements[3]).toContain('UPDATE classes');
    expect(query.mock.calls[3][1]).toEqual([['sched-1', 'sched-2']]);
  });

  it('cascades an exercise type to its branch_exercise_types, schedules and classes', async () => {
    const { queryRunner, query } = mockQueryRunner({
      'SELECT id FROM schedules': [{ id: 'sched-3' }],
    });

    await cascadeSoftDeleteExerciseType(queryRunner, 'type-1');

    const statements = query.mock.calls.map(([sql]: [string]) => sql as string);
    expect(statements[0]).toContain('UPDATE branch_exercise_types');
    expect(statements[0]).toContain('exercise_type_id');
    expect(statements[1]).toContain('SELECT id FROM schedules');
    expect(statements[2]).toContain('UPDATE schedules');
    expect(statements[3]).toContain('UPDATE classes');
  });

  it('skips the schedules/classes UPDATE entirely when nothing matches', async () => {
    const { queryRunner, query } = mockQueryRunner({
      'SELECT id FROM schedules': [],
    });

    await cascadeSoftDeleteBranch(queryRunner, 'branch-empty');

    const statements = query.mock.calls.map(([sql]: [string]) => sql as string);
    expect(statements.some((sql) => sql.startsWith('UPDATE schedules'))).toBe(
      false,
    );
    expect(statements.some((sql) => sql.includes('UPDATE classes'))).toBe(
      false,
    );
  });

  it('cascades a tenant to every one of its branches and exercise types', async () => {
    const { queryRunner, query } = mockQueryRunner({
      'SELECT id FROM branches': [{ id: 'branch-a' }, { id: 'branch-b' }],
      'SELECT id FROM exercise_types': [{ id: 'type-a' }],
      'SELECT id FROM schedules': [],
    });

    await cascadeSoftDeleteTenant(queryRunner, 'tenant-1');

    const statements = query.mock.calls.map(([sql]: [string]) => sql as string);
    expect(statements[0]).toContain('SELECT id FROM branches');
    expect(statements[1]).toContain('UPDATE branches');
    expect(query.mock.calls[1][1]).toEqual([['branch-a', 'branch-b']]);
    // 2 branches x (branch_exercise_types + schedules) + 1 exercise type x (branch_exercise_types + schedules)
    expect(
      statements.filter((sql) => sql.includes('UPDATE branch_exercise_types'))
        .length,
    ).toBe(3);
    expect(statements.some((sql) => sql.includes('plans'))).toBe(false);
    expect(statements.some((sql) => sql.includes('payment_methods'))).toBe(
      false,
    );
  });

  it('never relies on UPDATE...RETURNING anywhere in the cascade', async () => {
    const { queryRunner, query } = mockQueryRunner({
      'SELECT id FROM branches': [{ id: 'branch-a' }],
      'SELECT id FROM exercise_types': [{ id: 'type-a' }],
      'SELECT id FROM schedules': [{ id: 'sched-1' }],
    });

    await cascadeSoftDeleteTenant(queryRunner, 'tenant-1');

    const statements = query.mock.calls.map(([sql]: [string]) => sql as string);
    expect(statements.some((sql) => /RETURNING/i.test(sql))).toBe(false);
  });
});
