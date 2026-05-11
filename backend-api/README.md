# Curve Pilates API

Backend NestJS desplegado como AWS Lambda con AWS CDK.

## Comandos locales

```bash
npm install
npm run build
npm run start:prod
```

Servidor local por defecto:

```bash
http://localhost:8081
```

## Deploy manual

El deploy se hace manualmente con el perfil AWS `curve`:

```bash
make deploy
```

Bootstrap CDK, solo si la cuenta/región no está inicializada:

```bash
make bootstrap
```

## Infraestructura actual

- Runtime: AWS Lambda Node.js 20.
- Entrada HTTP: API Gateway HTTP API.
- Dominio: `https://api.curvexperience.com`.
- Base de datos: RDS PostgreSQL.
- Archivos: S3.

## Notas

- No hay CI/CD automático activo.
- No se usa ECS ni ECR para ejecutar la API.
- `cdk.out` y `dist` son generados localmente y no deben versionarse.
