import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import * as bodyParser from 'body-parser';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const allowedOrigins = process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',')
    : ['https://curvexperience.com', 'https://www.curvexperience.com'];
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
  });
  app.use(bodyParser.json({ limit: '50mb' }));
  app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));
  const port = process.env.PORT ?? 8081;
  await app.listen(port); // Escucha en 0.0.0.0 por defecto
  console.log(`Application is running on: http://localhost:${port}`);
}
bootstrap();
