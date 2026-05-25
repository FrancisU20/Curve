import json
import os
import pg8000.native
from datetime import datetime, timedelta
# v2


def lambda_handler(event, context):
    secret_value = os.getenv('EXPIRATION_SECRET')
    if not secret_value:
        raise ValueError('Missing required environment variable EXPIRATION_SECRET')

    try:
        secret_data = json.loads(secret_value)
    except json.JSONDecodeError as e:
        raise ValueError(f'Invalid JSON in EXPIRATION_SECRET: {e}')

    required_keys = {'DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD', 'DB_PORT'}
    missing = required_keys - set(secret_data.keys())
    if missing:
        raise ValueError(f'Missing keys in EXPIRATION_SECRET: {missing}')

    conn = None

    try:
        conn = pg8000.native.Connection(
            host=secret_data["DB_HOST"],
            database=secret_data["DB_NAME"],
            user=secret_data["DB_USER"],
            password=secret_data["DB_PASSWORD"],
            port=int(secret_data["DB_PORT"]),
            ssl_context=True,
            timeout=5,
        )

        now = datetime.utcnow() - timedelta(hours=5)
        today = now.strftime("%Y-%m-%d")
        time_now = now.strftime("%H:%M:%S")

        print("Hoy:", today)
        print("Hora actual Ecuador:", time_now)
        print("==============")

        conn.run("BEGIN")

        conn.run(
            "UPDATE public.users_plans SET status = 'C' WHERE status = 'A' AND plan_end < :today",
            today=today,
        )
        print("Planes afectados:", conn.row_count)

        conn.run(
            """
            UPDATE users_classes uc
            SET status = 'C'
            FROM classes c
            INNER JOIN schedules s ON c.schedule_id = s.id
            WHERE uc.class_id = c.id
              AND uc.status = 'A'
              AND (
                  c.class_date < :today
                  OR (c.class_date = :today AND s.end_hour <= :time_now::time)
              )
            """,
            today=today,
            time_now=time_now,
        )
        print("Clases afectadas:", conn.row_count)

        conn.run("COMMIT")
        return {
            "statusCode": 200,
            "body": json.dumps("✅ Actualización de planes y clases completada."),
        }

    except Exception as e:
        if conn:
            try:
                conn.run("ROLLBACK")
            except Exception:
                pass
        return {"statusCode": 500, "body": json.dumps(f"❌ Error: {str(e)}")}

    finally:
        if conn:
            conn.close()
