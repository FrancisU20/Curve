import { MigrationInterface, QueryRunner } from 'typeorm';

export class UseUsersPlansAsSalesSource1788282500000
  implements MigrationInterface
{
  name = 'UseUsersPlansAsSalesSource1788282500000';

  public async up(queryRunner: QueryRunner): Promise<void> {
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
            created_at, updated_at
          ) VALUES (
            NEW.id, NEW.user_id, NEW.plan_id, plan_record.name,
            plan_record.base_price, plan_record.classes_count, plan_record.classes_validity_period,
            plan_record.base_price, plan_record.base_price,
            CASE WHEN NEW.status IN ('A', 'C') THEN 'APPROVED' ELSE 'REQUESTED' END,
            NEW.created_at,
            CASE WHEN NEW.status IN ('A', 'C') THEN NEW.updated_at ELSE NULL END,
            NEW.created_at, NEW.updated_at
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
      ALTER TABLE membership_sales
      DROP COLUMN IF EXISTS is_historical_estimate
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS IDX_users_plans_sales_statistics
      ON users_plans(created_at, plan_id, user_id)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS IDX_users_plans_sales_statistics
    `);
    await queryRunner.query(`
      ALTER TABLE membership_sales
      ADD COLUMN IF NOT EXISTS is_historical_estimate boolean NOT NULL DEFAULT false
    `);
  }
}
