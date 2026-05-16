#!/usr/bin/env python3
"""
Create Cognito users that exist in PostgreSQL but are missing from Cognito.

Default mode is dry-run. Pass --apply to create missing users.
Existing Cognito users are never updated.
"""

from __future__ import annotations

import argparse
import os
import sys
import time
from dataclasses import dataclass
from typing import Iterable

import boto3
import psycopg2
from botocore.exceptions import ClientError
from psycopg2.extras import RealDictCursor


TEMP_PASSWORD = "Curve1234#"
DEFAULT_REGION = "us-east-2"
DEFAULT_DB_PORT = 5432
DEFAULT_ROLE = "client"
DEFAULT_DELAY_SECONDS = 0.25


@dataclass(frozen=True)
class DbUser:
    email: str
    role: str
    dni_number: str
    phone: str | None
    status: str | None

    @property
    def normalized_email(self) -> str:
        return normalize_email(self.email)


def normalize_email(email: str | None) -> str:
    return (email or "").strip().lower()


def normalize_ecuador_phone(phone: str | None) -> str | None:
    if not phone:
        return None

    value = "".join(phone.strip().split())
    if not value:
        return None
    if value.startswith("+"):
        return value
    if value.startswith("0"):
        return f"+593{value[1:]}"
    if value.startswith("593"):
        return f"+{value}"
    return value


def required_env(name: str) -> str:
    value = os.getenv(name)
    if not value:
        raise RuntimeError(f"Missing required environment variable: {name}")
    return value


def db_port() -> int:
    raw = os.getenv("DB_PORT")
    if not raw:
        return DEFAULT_DB_PORT
    try:
        return int(raw)
    except ValueError as exc:
        raise RuntimeError("DB_PORT must be an integer") from exc


def fetch_db_users() -> list[DbUser]:
    connection = psycopg2.connect(
        host=required_env("DB_HOST"),
        port=db_port(),
        user=required_env("DB_USER"),
        password=required_env("DB_PASSWORD"),
        dbname=required_env("DB_NAME"),
        sslmode=os.getenv("DB_SSLMODE", "require"),
        connect_timeout=10,
    )

    try:
        with connection.cursor(cursor_factory=RealDictCursor) as cursor:
            cursor.execute(
                """
                SELECT email, role, dni_number, phone, status
                FROM users
                WHERE email IS NOT NULL
                ORDER BY email ASC
                """
            )
            rows = cursor.fetchall()
    finally:
        connection.close()

    users: list[DbUser] = []
    seen: set[str] = set()

    for row in rows:
        email = normalize_email(row.get("email"))
        if not email:
            continue
        if email in seen:
            print(f"WARNING duplicate email in DB ignored after first row: {email}", file=sys.stderr)
            continue
        seen.add(email)
        users.append(
            DbUser(
                email=email,
                role=(row.get("role") or DEFAULT_ROLE).strip() or DEFAULT_ROLE,
                dni_number=str(row.get("dni_number") or ""),
                phone=row.get("phone"),
                status=row.get("status"),
            )
        )

    return users


def list_cognito_emails(client, user_pool_id: str) -> set[str]:
    emails: set[str] = set()
    paginator = client.get_paginator("list_users")

    for page in paginator.paginate(UserPoolId=user_pool_id):
        for user in page.get("Users", []):
            username = normalize_email(user.get("Username"))
            attributes = {
                attr.get("Name"): attr.get("Value")
                for attr in user.get("Attributes", [])
            }
            email = normalize_email(attributes.get("email")) or username
            if email:
                emails.add(email)

    return emails


def user_attributes(user: DbUser) -> list[dict[str, str]]:
    attributes = [
        {"Name": "email", "Value": user.email},
        {"Name": "email_verified", "Value": "true"},
        {"Name": "custom:role", "Value": user.role},
        {"Name": "custom:dniNumber", "Value": user.dni_number},
    ]

    phone = normalize_ecuador_phone(user.phone)
    if phone:
        attributes.extend(
            [
                {"Name": "phone_number", "Value": phone},
                {"Name": "phone_number_verified", "Value": "true"},
            ]
        )

    return attributes


def create_cognito_user(client, user_pool_id: str, user: DbUser) -> None:
    client.admin_create_user(
        UserPoolId=user_pool_id,
        Username=user.email,
        TemporaryPassword=TEMP_PASSWORD,
        MessageAction="SUPPRESS",
        UserAttributes=user_attributes(user),
    )


def print_missing(missing: Iterable[DbUser]) -> None:
    for index, user in enumerate(missing, start=1):
        phone = normalize_ecuador_phone(user.phone) or "-"
        status = user.status or "-"
        print(
            f"  [{index}] {user.email} role={user.role} dni={user.dni_number or '-'} "
            f"phone={phone} status={status}"
        )


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Create Cognito users that are present in PostgreSQL but missing from Cognito."
    )
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--dry-run", action="store_true", help="Show missing users without creating them.")
    mode.add_argument("--apply", action="store_true", help="Create missing users in Cognito.")
    parser.add_argument(
        "--delay-seconds",
        type=float,
        default=DEFAULT_DELAY_SECONDS,
        help=f"Delay between Cognito creates. Default: {DEFAULT_DELAY_SECONDS}",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    apply_changes = bool(args.apply)

    user_pool_id = required_env("COGNITO_USER_POOL_ID")
    region = os.getenv("AWS_REGION", DEFAULT_REGION)

    print("Curve Pilates Cognito user sync")
    print(f"Mode: {'apply' if apply_changes else 'dry-run'}")
    print(f"Region: {region}")
    print(f"User pool: {user_pool_id}")

    db_users = fetch_db_users()
    cognito = boto3.client("cognito-idp", region_name=region)
    cognito_emails = list_cognito_emails(cognito, user_pool_id)
    missing = [user for user in db_users if user.normalized_email not in cognito_emails]

    print("")
    print(f"DB users: {len(db_users)}")
    print(f"Cognito users: {len(cognito_emails)}")
    print(f"Missing in Cognito: {len(missing)}")

    if missing:
        print("")
        print_missing(missing)

    if not apply_changes:
        print("")
        print("Dry-run complete. No Cognito users were created.")
        return 0

    created = 0
    skipped = 0
    errors = 0

    print("")
    print("Creating missing Cognito users...")

    for index, user in enumerate(missing, start=1):
        try:
            print(f"  [{index}/{len(missing)}] {user.email} ... ", end="", flush=True)
            create_cognito_user(cognito, user_pool_id, user)
            created += 1
            print("created")
        except ClientError as exc:
            code = exc.response.get("Error", {}).get("Code")
            if code == "UsernameExistsException":
                skipped += 1
                print("skipped (already exists)")
                continue
            errors += 1
            message = exc.response.get("Error", {}).get("Message", str(exc))
            print(f"error ({code}: {message})")
        except Exception as exc:
            errors += 1
            print(f"error ({exc})")

        if args.delay_seconds > 0:
            time.sleep(args.delay_seconds)

    print("")
    print("Sync complete")
    print(f"Created: {created}")
    print(f"Skipped: {skipped}")
    print(f"Errors: {errors}")

    return 1 if errors else 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except RuntimeError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        raise SystemExit(2)
