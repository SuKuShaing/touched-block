-- Rellena las filas `day` de BestScore con las partidas ya jugadas (va aparte porque Postgres no
-- deja usar un valor de enum en la misma transacción en que se agregó). Solo inserta: si una
-- fila ya existe (p. ej. la creó la API nueva), la deja como está.
-- Mismo criterio que BestScoresService.record: partidas válidas de modo normal con dueño, el
-- mejor de cada día UTC (más destruidos, menos escapados, el más temprano) y el país actual.
INSERT INTO "BestScore" ("userId", "rulesVersion", "periodType", "periodKey", "country", "killed", "missed", "achievedAt", "runId")
SELECT DISTINCT ON (r."userId", r."rulesVersion", to_char(r."finishedAt", 'YYYY-MM-DD'))
       r."userId", r."rulesVersion", 'day'::"PeriodType", to_char(r."finishedAt", 'YYYY-MM-DD'),
       u."country", r."killed", r."missed", r."finishedAt", r."id"
FROM "Run" r
JOIN "User" u ON u."id" = r."userId"
WHERE r."status" = 'valid' AND r."mode" = 'normal'
  AND r."finishedAt" IS NOT NULL AND r."killed" IS NOT NULL AND r."missed" IS NOT NULL
ORDER BY r."userId", r."rulesVersion", to_char(r."finishedAt", 'YYYY-MM-DD'),
         r."killed" DESC, r."missed" ASC, r."finishedAt" ASC
ON CONFLICT ("userId", "rulesVersion", "periodType", "periodKey") DO NOTHING;
