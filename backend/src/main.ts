import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Both Caddies in front have private addresses: req.ip is the visitor's.
  app.set('trust proxy', ['loopback', 'linklocal', 'uniquelocal']);
  // Under /api on the site's own origin (Vite proxies it in dev, Caddy in
  // prod), so the session cookie stays same-origin.
  app.setGlobalPrefix('api');
  app.use(cookieParser());
  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
