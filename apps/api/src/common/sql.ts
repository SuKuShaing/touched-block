import { Prisma } from '../generated/prisma/client';

/** Timestamp UTC para comparar con columnas `timestamp(3)` (sin zona) de Prisma, sin depender de la zona de la sesión. */
export const utcTs = (d: Date) => Prisma.sql`(${d.toISOString()}::timestamptz AT TIME ZONE 'UTC')`;
