import type { Prisma } from '../generated/prisma/client';
import type { PrismaService } from './prisma.service';

/** Cliente de base de datos: el servicio de Prisma o el cliente de una transacción interactiva. */
export type Db = PrismaService | Prisma.TransactionClient;
