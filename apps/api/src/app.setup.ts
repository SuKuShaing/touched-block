import { BadRequestException, INestApplication, ValidationError, ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { IncomingMessage } from 'node:http';
import { AllExceptionsFilter } from './common/http-exception.filter';
import { AppConfig } from './config/app-config';

/** POST /runs/:id/finish (no hay prefijo global; la URL puede traer query). */
const FINISH_PATH = /^\/runs\/[^/?#]+\/finish\/?(?:[?#]|$)/i;
const isFinishJson = (req: IncomingMessage) =>
  req.method === 'POST' &&
  FINISH_PATH.test(req.url ?? '') &&
  (req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase() === 'application/json';

function flatten(errors: ValidationError[], parent = ''): { field: string; problems: string[] }[] {
  return errors.flatMap((e) => {
    const field = parent ? `${parent}.${e.property}` : e.property;
    const own = e.constraints ? [{ field, problems: Object.keys(e.constraints) }] : [];
    return [...own, ...flatten(e.children ?? [], field)];
  });
}

/** Configuración común a main.ts y a los tests e2e. */
export function configureApp(app: INestApplication) {
  const config = app.get(AppConfig);
  const express = app as NestExpressApplication;
  express.set('trust proxy', config.trustProxy);
  express.disable('x-powered-by');
  // CORS antes de los parsers: así un 413/400 del parser también lleva las cabeceras CORS
  app.enableCors({
    origin: config.corsOrigins.includes('*') ? true : config.corsOrigins,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 86400,
  });
  // POST /runs/:id/finish: hasta 2,5 MB (110.000 toques, MAX_INPUTS); el resto, 1 MB.
  // El primer parser JSON que lee el cuerpo gana; si `type` da false, pasa al siguiente.
  express.useBodyParser('json', { limit: '2.5mb', type: isFinishJson });
  express.useBodyParser('json', { limit: '1mb' });
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) =>
        new BadRequestException({
          statusCode: 400,
          code: 'validation_error',
          message: 'Datos inválidos.',
          fields: flatten(errors),
        }),
    }),
  );
  app.enableShutdownHooks();
  return app;
}
