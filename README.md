# Curve Pilates - Root CDK Stack

Este repositorio administra una infraestructura unificada para Curve Pilates:

- **Backend API**: Lambda Node.js + API Gateway (subdominio `api.curvexperience.com`)
- **Frontend**: Expo React Native Web + S3 + CloudFront (dominio apex `curvexperience.com`)
- **Expiration Processor**: Lambda Python programada cada hora

## Estructura de carpetas

- `frontend-app/` — aplicación Expo React Native (iOS, Android, Web)
- `backend-api/` — servicio NestJS / Lambda API
- `expiration-processor/` — Lambda Python de expiración
- `lib/` — stack CDK raíz que despliega todo
- `bin/` — punto de entrada CDK

## Despliegue Rápido

```bash
make deploy
```

## Comandos Disponibles

```bash
make help      # Ver todos los comandos disponibles
make install   # Instalar dependencias
make build     # Construir TypeScript
make synth     # Sintetizar stack CDK
make deploy    # Desplegar toda la infraestructura
make clean     # Limpiar artifacts de build
make test      # Ejecutar tests
make lint      # Ejecutar linter
make format    # Formatear código
```

## Requisitos

- Node.js 20+
- AWS CLI configurado o credenciales AWS válidas en el entorno local
- Make (macOS/Linux)

## Secretos y configuración segura

- El root CDK inyecta secretos desde **AWS Secrets Manager** a los Lambdas.
- No hay credenciales AWS hardcodeadas en el repositorio.
- Las funciones leen datos sensibles desde un secreto central.
- El deployment usa permisos IAM del usuario/rol que ejecuta `cdk deploy`.

## Qué necesitas preparar

1. Crea un secreto en AWS Secrets Manager en `us-east-2` con los campos:
   - `DB_HOST`
   - `DB_NAME`
   - `DB_USER`
   - `DB_PASSWORD`
   - `DB_PORT`
   - `SECRET_KEY`
2. Ajusta el ARN del secreto en `lib/curve-pilates-root-stack.ts` si tu secreto tiene otro nombre.
3. Asegúrate de que tu usuario o perfil AWS tenga permisos para:
   - leer secretos de Secrets Manager
   - crear/actualizar Lambdas
   - desplegar CloudFront, S3, Route53 y EventBridge

## Arquitectura

- **Frontend**: `https://curvexperience.com/` (CloudFront + S3)
- **API**: `https://api.curvexperience.com/` (API Gateway + Lambda)
- **Expiration**: Lambda programada cada hora (EventBridge)
