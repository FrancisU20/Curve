# Curve Pilates API

Aplicación NestJS 10 desplegada como Lambda Node.js 22 detrás de API Gateway HTTP.

La fuente técnica canónica es
[`../docs/modules/backend-api.adoc`](../docs/modules/backend-api.adoc); el inventario de
operaciones está en
[`../docs/matrices/interfaces.adoc`](../docs/matrices/interfaces.adoc).

## Comandos locales

```bash
npm ci
npm run start:dev
npm run build
npx eslint "{src,apps,libs,test}/**/*.ts"
npm test -- --passWithNoTests
```

El servidor local usa por defecto `http://localhost:8081`. El despliegue se controla
desde la raíz del monorepo; este README no es una fuente independiente de arquitectura
ni operación.
