-- Índice parcial para la limpieza horaria: partidas que todavía guardan los toques (inputs).
-- A los 20 días se les quitan, así que el índice queda chico. Solo agrega; no borra nada.
CREATE INDEX IF NOT EXISTS "Run_finishedAt_inputs_idx" ON "Run"("finishedAt") WHERE "inputs" IS NOT NULL;
