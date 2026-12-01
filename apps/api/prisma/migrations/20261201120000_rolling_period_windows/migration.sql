-- Rankings de semana/mes/año como ventanas móviles (últimos 7/30/365 días). No borra nada.

-- Nueva fila de BestScore: el mejor puntaje de cada día UTC ("2026-12-01").
ALTER TYPE "PeriodType" ADD VALUE IF NOT EXISTS 'day' BEFORE 'week';

-- Agrandar varchar(8) -> varchar(10) no reescribe la tabla ni los índices en Postgres.
ALTER TABLE "BestScore" ALTER COLUMN "periodKey" SET DATA TYPE VARCHAR(10);

-- Partidas válidas de modo normal terminadas desde una hora dada (el día en que empieza la ventana).
CREATE INDEX IF NOT EXISTS "Run_status_mode_finishedAt_idx" ON "Run"("status", "mode", "finishedAt");
