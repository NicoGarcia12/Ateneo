import type { NextFunction, Request, Response } from 'express';
// Con el caché de ts-jest frío, el primer import de la app compila todo src/ con chequeo de tipos (~5 s) y ese costo caía en el
// primer test de cada archivo, que fallaba por timeout de forma intermitente. El setup no tiene timeout: se paga acá.
// Los jest.mock de abajo se elevan por encima de este import, así que la app ya carga con el Prisma en memoria.
import 'src/app';

// Ningún test toca la base real: todo import de src/config/prisma recibe el Prisma en memoria
jest.mock('src/config/prisma', () => jest.requireActual('./support/fake-prisma'));

// Que el .env del desarrollador (JWT_SECRET_KEY, TRUST_PROXY, BREVO_API_KEY, MAIL_*, DATABASE_URL) no cambie el resultado de los tests
jest.mock('dotenv', () => ({ config: () => ({ parsed: {} }) }));

jest.mock('morgan', () => () => (_req: Request, _res: Response, next: NextFunction) => next());
