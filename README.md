# Curve Pilates

Monorepo de la plataforma Curve Pilates: aplicación Expo para iOS/Android/Web, API
NestJS en AWS Lambda, PostgreSQL, proceso programado de expiración e infraestructura
AWS CDK.

La documentación técnica canónica está en
[`docs/resumen_tecnico_curve.adoc`](docs/resumen_tecnico_curve.adoc), con versiones
derivadas HTML y PDF. El detalle selectivo vive en `docs/modules/`, `docs/matrices/` y
`docs/diagrams/`.

## Validación local

```bash
npm run build
CI=true npm run synth
cd backend-api && npm run build
cd frontend-app && npx tsc --noEmit
```

## Operación

Producción se despliega mediante `.github/workflows/deploy.yml` o `make deploy`. Antes
de un despliegue manual se debe usar el perfil AWS `curve` en `us-east-2`.

Los entrypoints CDK de producción y desarrollo están versionados bajo `bin/` y son los
referenciados por `cdk.json` y los workflows. Consultar
`docs/modules/infraestructura.adoc` antes de synth/deploy.
