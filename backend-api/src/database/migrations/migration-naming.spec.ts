import { CreateAdminStatisticsHistory1788236859982 } from './1788236859982-CreateAdminStatisticsHistory';
import { UseUsersPlansAsSalesSource1788282500000 } from './1788282500000-UseUsersPlansAsSalesSource';
import { CreateTenancyFoundation1788400000000 } from './1788400000000-CreateTenancyFoundation';
import { RetireUsersPlanAnalyticsTrigger1788401000000 } from './1788401000000-RetireUsersPlanAnalyticsTrigger';
import { CreateRolesPerTenant1788402000000 } from './1788402000000-CreateRolesPerTenant';
import { AddTenancyAndTypeAllocationsToPlans1788403000000 } from './1788403000000-AddTenancyAndTypeAllocationsToPlans';
import { AddTenancyAndConsumptionToUsersPlans1788404000000 } from './1788404000000-AddTenancyAndConsumptionToUsersPlans';
import { AddBranchTypeToSchedulesAndPlanToBookings1788405000000 } from './1788405000000-AddBranchTypeToSchedulesAndPlanToBookings';
import { AddSoftDeleteToRemainingEntities1788406000000 } from './1788406000000-AddSoftDeleteToRemainingEntities';
import { AddTenancyToPaymentsFilesAndNutrition1788407000000 } from './1788407000000-AddTenancyToPaymentsFilesAndNutrition';
import { SeedCurvePaymentMethod1788408000000 } from './1788408000000-SeedCurvePaymentMethod';
import { AddDataIntegrityConstraints1789284330750 } from './1789284330750-AddDataIntegrityConstraints';
import { AddMissingForeignKeyIndexes1789284511180 } from './1789284511180-AddMissingForeignKeyIndexes';
import { AddSoftDeleteToPaymentsFilesAndNutrition1789284561104 } from './1789284561104-AddSoftDeleteToPaymentsFilesAndNutrition';
import { RenameFileAssetToFileAssets1789284661451 } from './1789284661451-RenameFileAssetToFileAssets';
import { AddCurrencyToPlans1789284753623 } from './1789284753623-AddCurrencyToPlans';
import { ArchiveLegacyAnalyticsAndCloseSchemaGaps1789346591852 } from './1789346591852-ArchiveLegacyAnalyticsAndCloseSchemaGaps';
import { SplitOtpChallengeFromUsers1789347771884 } from './1789347771884-SplitOtpChallengeFromUsers';
import { SplitPaymentMethodBankDetails1789348382899 } from './1789348382899-SplitPaymentMethodBankDetails';
import { SplitClassAttendanceFromUsersClasses1789348676185 } from './1789348676185-SplitClassAttendanceFromUsersClasses';
import { ConvertNutritionalDataToJsonb1789349063757 } from './1789349063757-ConvertNutritionalDataToJsonb';
import { AddSecondaryForeignKeyIndexes1789350915661 } from './1789350915661-AddSecondaryForeignKeyIndexes';
import { AddSharedPoolPlanSupport1789360000000 } from './1789360000000-AddSharedPoolPlanSupport';
import { AddActiveBranchToUsers1789370000000 } from './1789370000000-AddActiveBranchToUsers';
import { ActivateAquaPilatesAtTriana1789380000000 } from './1789380000000-ActivateAquaPilatesAtTriana';
import { SeedAquaPilatesAtTriana1789385000000 } from './1789385000000-SeedAquaPilatesAtTriana';
import { ConvertLegacyPlansToMasterPlans1789390000000 } from './1789390000000-ConvertLegacyPlansToMasterPlans';
import { AddUniquePendingPlanIndex1789395000000 } from './1789395000000-AddUniquePendingPlanIndex';
import { QueryRunner } from 'typeorm';

describe('database migrations', () => {
  it('uses the 13-digit JavaScript timestamp required by TypeORM', () => {
    const migrations = [
      new CreateAdminStatisticsHistory1788236859982(),
      new UseUsersPlansAsSalesSource1788282500000(),
      new CreateTenancyFoundation1788400000000(),
      new RetireUsersPlanAnalyticsTrigger1788401000000(),
      new CreateRolesPerTenant1788402000000(),
      new AddTenancyAndTypeAllocationsToPlans1788403000000(),
      new AddTenancyAndConsumptionToUsersPlans1788404000000(),
      new AddBranchTypeToSchedulesAndPlanToBookings1788405000000(),
      new AddSoftDeleteToRemainingEntities1788406000000(),
      new AddTenancyToPaymentsFilesAndNutrition1788407000000(),
      new SeedCurvePaymentMethod1788408000000(),
      new AddDataIntegrityConstraints1789284330750(),
      new AddMissingForeignKeyIndexes1789284511180(),
      new AddSoftDeleteToPaymentsFilesAndNutrition1789284561104(),
      new RenameFileAssetToFileAssets1789284661451(),
      new AddCurrencyToPlans1789284753623(),
      new ArchiveLegacyAnalyticsAndCloseSchemaGaps1789346591852(),
      new SplitOtpChallengeFromUsers1789347771884(),
      new SplitPaymentMethodBankDetails1789348382899(),
      new SplitClassAttendanceFromUsersClasses1789348676185(),
      new ConvertNutritionalDataToJsonb1789349063757(),
      new AddSecondaryForeignKeyIndexes1789350915661(),
      new AddSharedPoolPlanSupport1789360000000(),
      new AddActiveBranchToUsers1789370000000(),
      new ActivateAquaPilatesAtTriana1789380000000(),
      new SeedAquaPilatesAtTriana1789385000000(),
      new ConvertLegacyPlansToMasterPlans1789390000000(),
      new AddUniquePendingPlanIndex1789395000000(),
    ];

    for (const migration of migrations) {
      expect(migration.constructor.name).toMatch(/\d{13}$/);
      expect(migration.name).toMatch(/\d{13}$/);
    }
  });

  it('removes the historical estimate column after replacing its trigger dependency', async () => {
    const migration = new UseUsersPlansAsSalesSource1788282500000();
    const query = jest.fn().mockResolvedValue(undefined);

    await migration.up({ query } as unknown as QueryRunner);

    const statements = query.mock.calls.map(([sql]) => String(sql));
    expect(statements[0]).toContain(
      'CREATE OR REPLACE FUNCTION capture_users_plan_analytics()',
    );
    expect(statements[0]).not.toContain('is_historical_estimate');
    expect(statements[1]).toContain(
      'DROP COLUMN IF EXISTS is_historical_estimate',
    );
  });

  it('retires the users_plan_analytics trigger and function without dropping their tables', async () => {
    const migration = new RetireUsersPlanAnalyticsTrigger1788401000000();
    const query = jest.fn().mockResolvedValue(undefined);

    await migration.up({ query } as unknown as QueryRunner);

    const statements = query.mock.calls.map(([sql]) => String(sql));
    expect(statements[0]).toContain(
      'DROP TRIGGER IF EXISTS TR_users_plan_analytics',
    );
    expect(statements[1]).toContain(
      'DROP FUNCTION IF EXISTS capture_users_plan_analytics()',
    );
    expect(statements.join('\n')).not.toContain('DROP TABLE');
  });
});
