import json
import os
import pg8000.native
# v3: "ahora" ya no es un offset UTC-5 fijo calculado en Python — cada fila
# se compara contra la zona horaria de SU PROPIO tenant (tenants.timezone),
# resuelta por Postgres via AT TIME ZONE. Con un solo tenant hoy
# (America/Guayaquil) el resultado observable es el mismo; en cuanto exista
# un tenant en otra zona horaria, cada uno expira según la suya.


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

        conn.run("BEGIN")

        conn.run(
            """
            UPDATE users_plans up
            SET status = 'C'
            FROM tenants t
            WHERE up.tenant_id = t.id
              AND up.status = 'A'
              AND up.deleted_at IS NULL
              AND up.plan_end < (now() AT TIME ZONE t.timezone)::date
            """
        )
        print("Planes afectados:", conn.row_count)

        conn.run(
            """
            UPDATE users_classes uc
            SET status = 'C'
            FROM classes c
            INNER JOIN schedules s ON c.schedule_id = s.id
            INNER JOIN branches b ON s.branch_id = b.id
            INNER JOIN tenants t ON b.tenant_id = t.id
            WHERE uc.class_id = c.id
              AND uc.status = 'A'
              AND uc.deleted_at IS NULL
              AND c.deleted_at IS NULL
              AND s.deleted_at IS NULL
              AND (
                  c.class_date < (now() AT TIME ZONE t.timezone)::date
                  OR (
                      c.class_date = (now() AT TIME ZONE t.timezone)::date
                      AND s.end_hour <= (now() AT TIME ZONE t.timezone)::time
                  )
              )
            """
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
