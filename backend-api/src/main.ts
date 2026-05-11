import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import * as bodyParser from 'body-parser';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();
  app.use(bodyParser.json({ limit: '50mb' }));
  app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));
  const port = process.env.PORT ?? 8081;
  await app.listen(port); // Escucha en 0.0.0.0 por defecto
  console.log(`Application is running on: http://localhost:${port}`);
}
bootstrap();
