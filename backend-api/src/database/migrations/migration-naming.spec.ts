import { CreateAdminStatisticsHistory1788236859982 } from './1788236859982-CreateAdminStatisticsHistory';

describe('database migrations', () => {
  it('uses the 13-digit JavaScript timestamp required by TypeORM', () => {
    const migration = new CreateAdminStatisticsHistory1788236859982();

    expect(migration.constructor.name).toMatch(/\d{13}$/);
    expect(migration.name).toMatch(/\d{13}$/);
  });
});
