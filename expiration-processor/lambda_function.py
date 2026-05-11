import json
import os
import psycopg2
from datetime import datetime, timedelta


def lambda_handler(event, context):
    secret_value = os.getenv('EXPIRATION_SECRET')
    if not secret_value:
        raise ValueError('Missing required environment variable EXPIRATION_SECRET')

    # Obtener secretos desde el valor inyectado por Lambda Secrets Manager
    secret_data = json.loads(secret_value)

    try:
        conn = psycopg2.connect(
            host=secret_data["DB_HOST"],
            dbname=secret_data["DB_NAME"],
            user=secret_data["DB_USER"],
            password=secret_data["DB_PASSWORD"],
            port=secret_data["DB_PORT"],
        )
        cursor = conn.cursor()

        # Hora actual UTC-5 (Ecuador)
        now = datetime.utcnow() - timedelta(hours=5)
        today = now.strftime("%Y-%m-%d")
        time_now = now.strftime("%H:%M:%S") 

        # 🔁 Actualizar planes vencidos
        cursor.execute(
            """
            UPDATE public.users_plans
            SET status = 'E'
            WHERE status = 'A' AND plan_end < %s;
        """,
            (today,),
        )

        print("Planes afectados:", cursor.rowcount)

        print("==============")

        print("Hoy:", today)
        print("Hora actual Ecuador:", time_now)

        cursor.execute(
            """
            UPDATE users_classes uc
            SET status = 'E'
            FROM classes c
            INNER JOIN schedules s ON c.schedule_id = s.id
            WHERE uc.class_id = c.id
            AND uc.status = 'A'
            AND (
                c.class_date < %s
                OR (c.class_date = %s AND s.end_hour <= %s::time)
            );
        """,
            (today, today, time_now),
        )

        print("Clases afectadas:", cursor.rowcount)

        conn.commit()
        return {
            "statusCode": 200,
            "body": json.dumps("✅ Actualización de planes y clases completada."),
        }

    except Exception as e:
        conn.rollback()
        return {"statusCode": 500, "body": json.dumps(f"❌ Error: {str(e)}")}

    finally:
        cursor.close()
        conn.close()
