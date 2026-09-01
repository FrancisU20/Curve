# Cognito User Sync

Sincroniza usuarios que existen en PostgreSQL (`users`) pero faltan en AWS Cognito.

Este archivo es el runbook operativo específico del script. La arquitectura y los
riesgos canónicos del backend se mantienen en
[`../../../docs/modules/backend-api.adoc`](../../../docs/modules/backend-api.adoc) y
[`../../../docs/matrices/riesgos.adoc`](../../../docs/matrices/riesgos.adoc).

El script es seguro por defecto: si no pasas `--apply`, corre en `--dry-run` y no crea usuarios.

## Variables requeridas

```bash
export DB_HOST=...
export DB_PORT=5432
export DB_USER=...
export DB_PASSWORD=...
export DB_NAME=...
export COGNITO_USER_POOL_ID=us-east-2_...
export AWS_REGION=us-east-2
```

Definir los valores mediante variables de entorno o un gestor de secretos; no
guardarlos en este README ni en archivos versionados.

## Instalacion

```bash
cd backend-api/scripts/cognito_user_sync
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
```

## Uso

Ver usuarios faltantes sin crear nada:

```bash
.venv/bin/python sync_missing_cognito_users.py --dry-run
```

Crear solo los usuarios faltantes:

```bash
.venv/bin/python sync_missing_cognito_users.py --apply
```

Los usuarios que ya existen en Cognito no se modifican.
