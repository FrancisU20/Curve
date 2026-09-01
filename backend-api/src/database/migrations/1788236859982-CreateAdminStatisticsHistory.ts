import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAdminStatisticsHistory1788236859982
  implements MigrationInterface
{
  name = 'CreateAdminStatisticsHistory1788236859982';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS membership_sales (
        id bigserial PRIMARY KEY,
        user_plan_id uuid UNIQUE,
        user_id uuid,
        plan_id uuid,
        plan_name_snapshot varchar(255) NOT NULL,
        plan_price_snapshot numeric(10,2) NOT NULL DEFAULT 0,
        classes_count_snapshot integer,
        validity_days_snapshot integer,
        amount numeric(10,2) NOT NULL DEFAULT 0,
        discount numeric(10,2) NOT NULL DEFAULT 0,
        net_amount numeric(10,2) NOT NULL DEFAULT 0,
        currency char(3) NOT NULL DEFAULT 'USD',
        payment_method_id uuid,
        status varchar(20) NOT NULL DEFAULT 'REQUESTED',
        requested_at timestamptz NOT NULL DEFAULT now(),
        approved_at timestamptz,
        rejected_at timestamptz,
        refunded_at timestamptz,
        approved_by uuid,
        is_historical_estimate boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT CK_membership_sales_status
          CHECK (status IN ('REQUESTED', 'APPROVED', 'REJECTED', 'REFUNDED'))
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS users_plan_events (
        id bigserial PRIMARY KEY,
        user_plan_id uuid,
        user_id uuid,
        plan_id uuid,
        event_type varchar(30) NOT NULL,
        from_status char(1),
        to_status char(1),
        occurred_at timestamptz NOT NULL DEFAULT now(),
        actor_user_id uuid,
        metadata jsonb NOT NULL DEFAULT '{}'::jsonb
      )
    `);
    await queryRunner.query(`
      ALTER TABLE users_classes
        ADD COLUMN IF NOT EXISTS attendance_status varchar(12) NOT NULL DEFAULT 'UNKNOWN',
        ADD COLUMN IF NOT EXISTS attendance_marked_at timestamptz,
        ADD COLUMN IF NOT EXISTS attendance_marked_by uuid,
        ADD COLUMN IF NOT EXISTS cancelled_at timestamptz
    `);
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'CK_users_classes_attendance_status'
        ) THEN
          ALTER TABLE users_classes
            ADD CONSTRAINT "CK_users_classes_attendance_status"
            CHECK (attendance_status IN ('UNKNOWN', 'ATTENDED', 'NO_SHOW'));
        END IF;
      END $$
    `);
    await queryRunner.query(`
      UPDATE users_classes
      SET cancelled_at = updated_at
      WHERE status = 'X' AND cancelled_at IS NULL
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_membership_sales_status_approved_plan ON membership_sales(status, approved_at, plan_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_membership_sales_user_approved ON membership_sales(user_id, approved_at)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_membership_sales_requested ON membership_sales(status, requested_at)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_users_plan_events_plan_occurred ON users_plan_events(user_plan_id, occurred_at)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_users_plan_events_type_occurred ON users_plan_events(event_type, occurred_at)`,
    );

    await queryRunner.query(`
      INSERT INTO membership_sales (
        user_plan_id, user_id, plan_id, plan_name_snapshot,
        plan_price_snapshot, classes_count_snapshot, validity_days_snapshot,
        amount, net_amount, status, requested_at, approved_at,
        is_historical_estimate, created_at, updated_at
      )
      SELECT
        up.id, up.user_id, up.plan_id, p.name,
        p.base_price, p.classes_count, p.classes_validity_period,
        p.base_price, p.base_price,
        CASE WHEN up.status IN ('A', 'C') THEN 'APPROVED' ELSE 'REQUESTED' END,
        up.created_at,
        CASE WHEN up.status IN ('A', 'C') THEN up.updated_at ELSE NULL END,
        true, up.created_at, up.updated_at
      FROM users_plans up
      JOIN plans p ON p.id = up.plan_id
      ON CONFLICT (user_plan_id) DO NOTHING
    `);
    await queryRunner.query(`
      INSERT INTO users_plan_events (
        user_plan_id, user_id, plan_id, event_type,
        from_status, to_status, occurred_at, metadata
      )
      SELECT id, user_id, plan_id, 'HISTORICAL_IMPORT', NULL, status,
             created_at, jsonb_build_object('estimated', true)
      FROM users_plans
      WHERE NOT EXISTS (
        SELECT 1 FROM users_plan_events e
        WHERE e.user_plan_id = users_plans.id
      )
    `);

    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION capture_users_plan_analytics()
      RETURNS trigger AS $$
      DECLARE
        plan_record plans%ROWTYPE;
        event_name varchar(30);
      BEGIN
        IF TG_OP = 'DELETE' THEN
          INSERT INTO users_plan_events (
            user_plan_id, user_id, plan_id, event_type,
            from_status, occurred_at, metadata
          ) VALUES (
            OLD.id, OLD.user_id, OLD.plan_id, 'DELETED',
            OLD.status, now(), jsonb_build_object('paymentPhotoPresent', OLD.payment_photo IS NOT NULL)
          );
          RETURN OLD;
        END IF;

        SELECT * INTO plan_record FROM plans WHERE id = NEW.plan_id;

        IF TG_OP = 'INSERT' THEN
          INSERT INTO users_plan_events (
            user_plan_id, user_id, plan_id, event_type, to_status, occurred_at
          ) VALUES (NEW.id, NEW.user_id, NEW.plan_id, 'REQUESTED', NEW.status, NEW.created_at);

          INSERT INTO membership_sales (
            user_plan_id, user_id, plan_id, plan_name_snapshot,
            plan_price_snapshot, classes_count_snapshot, validity_days_snapshot,
            amount, net_amount, status, requested_at, approved_at,
            is_historical_estimate, created_at, updated_at
          ) VALUES (
            NEW.id, NEW.user_id, NEW.plan_id, plan_record.name,
            plan_record.base_price, plan_record.classes_count, plan_record.classes_validity_period,
            plan_record.base_price, plan_record.base_price,
            CASE WHEN NEW.status IN ('A', 'C') THEN 'APPROVED' ELSE 'REQUESTED' END,
            NEW.created_at,
            CASE WHEN NEW.status IN ('A', 'C') THEN NEW.updated_at ELSE NULL END,
            false, NEW.created_at, NEW.updated_at
          ) ON CONFLICT (user_plan_id) DO NOTHING;
          RETURN NEW;
        END IF;

        IF NEW.plan_id IS DISTINCT FROM OLD.plan_id THEN
          INSERT INTO users_plan_events (
            user_plan_id, user_id, plan_id, event_type, occurred_at, metadata
          ) VALUES (
            NEW.id, NEW.user_id, NEW.plan_id, 'PLAN_CHANGED', now(),
            jsonb_build_object('fromPlanId', OLD.plan_id, 'toPlanId', NEW.plan_id)
          );

          UPDATE membership_sales SET
            plan_id = NEW.plan_id,
            plan_name_snapshot = plan_record.name,
            plan_price_snapshot = plan_record.base_price,
            classes_count_snapshot = plan_record.classes_count,
            validity_days_snapshot = plan_record.classes_validity_period,
            amount = plan_record.base_price,
            net_amount = plan_record.base_price - discount,
            updated_at = now()
          WHERE user_plan_id = NEW.id AND status = 'REQUESTED';
        END IF;

        IF NEW.status IS DISTINCT FROM OLD.status THEN
          event_name := CASE
            WHEN NEW.status = 'A' THEN 'ACTIVATED'
            WHEN NEW.status = 'C' THEN 'COMPLETED'
            WHEN NEW.status = 'I' AND OLD.status = 'A' THEN 'DEACTIVATED'
            ELSE 'STATUS_CHANGED'
          END;

          INSERT INTO users_plan_events (
            user_plan_id, user_id, plan_id, event_type,
            from_status, to_status, occurred_at
          ) VALUES (
            NEW.id, NEW.user_id, NEW.plan_id, event_name,
            OLD.status, NEW.status, now()
          );

          IF NEW.status = 'A' THEN
            UPDATE membership_sales SET
              status = 'APPROVED',
              approved_at = COALESCE(approved_at, now()),
              updated_at = now()
            WHERE user_plan_id = NEW.id;
          END IF;
        END IF;

        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);
    await queryRunner.query(`
      DROP TRIGGER IF EXISTS TR_users_plan_analytics ON users_plans;
      CREATE TRIGGER TR_users_plan_analytics
      AFTER INSERT OR UPDATE OR DELETE ON users_plans
      FOR EACH ROW EXECUTE FUNCTION capture_users_plan_analytics()
    `);
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION capture_users_class_timestamps()
      RETURNS trigger AS $$
      BEGIN
        IF NEW.status = 'X' AND OLD.status IS DISTINCT FROM 'X' THEN
          NEW.cancelled_at := now();
        END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);
    await queryRunner.query(`
      DROP TRIGGER IF EXISTS TR_users_class_timestamps ON users_classes;
      CREATE TRIGGER TR_users_class_timestamps
      BEFORE UPDATE ON users_classes
      FOR EACH ROW EXECUTE FUNCTION capture_users_class_timestamps()
    `);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_users_plans_statistics ON users_plans(status, plan_start, plan_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_users_classes_statistics ON users_classes(class_id, status, created_at)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_classes_statistics ON classes(class_date, schedule_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_users_statistics ON users(created_at, status, role)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS TR_users_class_timestamps ON users_classes`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS capture_users_class_timestamps()`,
    );
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS TR_users_plan_analytics ON users_plans`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS capture_users_plan_analytics()`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS users_plan_events`);
    await queryRunner.query(`DROP TABLE IF EXISTS membership_sales`);
    await queryRunner.query(`DROP INDEX IF EXISTS IDX_users_plans_statistics`);
    await queryRunner.query(
      `DROP INDEX IF EXISTS IDX_users_classes_statistics`,
    );
    await queryRunner.query(`DROP INDEX IF EXISTS IDX_classes_statistics`);
    await queryRunner.query(`DROP INDEX IF EXISTS IDX_users_statistics`);
    await queryRunner.query(`
      ALTER TABLE users_classes
        DROP CONSTRAINT IF EXISTS "CK_users_classes_attendance_status",
        DROP COLUMN IF EXISTS attendance_status,
        DROP COLUMN IF EXISTS attendance_marked_at,
        DROP COLUMN IF EXISTS attendance_marked_by,
        DROP COLUMN IF EXISTS cancelled_at
    `);
  }
}
