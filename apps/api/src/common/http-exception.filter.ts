import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { Prisma } from '../generated/prisma/client';

const DEFAULTS: Record<number, [code: string, message: string]> = {
  400: ['bad_request', 'Solicitud inválida.'],
  401: ['unauthorized', 'Debes iniciar sesión.'],
  403: ['forbidden', 'No tienes permiso para hacer esto.'],
  404: ['not_found', 'No encontrado.'],
  409: ['conflict', 'Conflicto con el estado actual.'],
  413: ['payload_too_large', 'La solicitud es demasiado grande.'],
  429: ['too_many_requests', 'Demasiadas solicitudes. Espera un momento e inténtalo de nuevo.'],
  500: ['internal_error', 'Error interno del servidor.'],
  503: ['unavailable', 'Servicio no disponible.'],
};

/** Normaliza todos los errores a `{ statusCode, code, message, ... }` con mensajes en español. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly log = new Logger('Errores');

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let body: Record<string, unknown> | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const r = exception.getResponse();
      if (r && typeof r === 'object' && typeof (r as { code?: unknown }).code === 'string') {
        body = r as Record<string, unknown>;
      }
    } else if (isBodyParserError(exception)) {
      status = exception.status;
    } else if (isDbBusy(exception)) {
      // la base no dio abasto (consulta cortada por statement_timeout o sin conexión libre a tiempo):
      // 503 para que el cliente reintente, sin el stack completo en el log
      status = HttpStatus.SERVICE_UNAVAILABLE;
      body = { statusCode: status, code: 'db_unavailable', message: 'El servidor está ocupado. Inténtalo de nuevo.' };
      // de los mensajes de Prisma basta la última línea ("... Code: `57014`. Message: ...")
      this.log.warn(`Base de datos ocupada: ${(exception as Error).message.trim().split('\n').pop()}`);
    } else {
      this.log.error(exception instanceof Error ? (exception.stack ?? exception.message) : String(exception));
    }

    if (!body) {
      const [code, message] = DEFAULTS[status] ?? DEFAULTS[status >= 500 ? 500 : 400];
      body = { statusCode: status, code, message };
    }
    res.status(status).json(body);
  }
}

function isBodyParserError(e: unknown): e is { status: number; type: string } {
  return !!e && typeof e === 'object' && typeof (e as { status?: unknown }).status === 'number' && typeof (e as { type?: unknown }).type === 'string';
}

/**
 * Errores de la base por sobrecarga (no por un fallo del código), que se responden con 503 `db_unavailable`:
 * - P2010 (consulta cruda) / P2039 (consulta de modelo) con código de Postgres 57014: la cortó
 *   `statement_timeout` (DB_STATEMENT_TIMEOUT_MS);
 * - P2028: una `$transaction` interactiva no pudo empezar a tiempo (`maxWait`);
 * - `timeout exceeded when trying to connect` (pg-pool): no hubo conexión libre en DB_CONNECTION_TIMEOUT_MS.
 * Formas comprobadas en test/db-timeouts.e2e-spec.ts.
 */
export function isDbBusy(e: unknown): boolean {
  if (e instanceof Prisma.PrismaClientKnownRequestError) {
    if (e.code === 'P2028') return true;
    if (e.code === 'P2010' || e.code === 'P2039') {
      const cause = (e.meta?.driverAdapterError as { cause?: { originalCode?: unknown } } | undefined)?.cause;
      return cause?.originalCode === '57014' || /\b57014\b/.test(e.message);
    }
    return false;
  }
  return e instanceof Error && /timeout exceeded when trying to connect/.test(e.message);
}
