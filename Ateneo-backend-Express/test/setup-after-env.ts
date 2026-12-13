import type { NextFunction, Request, Response } from 'express';
import type * as ExpressRateLimit from 'express-rate-limit';
import type * as RateLimitStores from './support/rate-limit-stores';
// Con el caché de ts-jest frío, el primer import de la app transpila todo src/ y ese costo caía en el primer test de cada
// archivo, que fallaba por timeout de forma intermitente. El setup no tiene timeout: se paga acá.
// Los jest.mock de abajo se elevan por encima de este import, así que la app ya carga con el Prisma en memoria.
import 'src/app';

// Ningún test toca la base real: todo import de src/config/prisma recibe el Prisma en memoria
jest.mock('src/config/prisma', () => jest.requireActual('./support/fake-prisma'));

// Que el .env del desarrollador (JWT_SECRET_KEY, TRUST_PROXY, BREVO_API_KEY, MAIL_*, DATABASE_URL) no cambie el resultado de los tests
jest.mock('dotenv', () => ({ config: () => ({ parsed: {} }) }));

jest.mock('morgan', () => () => (_req: Request, _res: Response, next: NextFunction) => next());

// Mismo MemoryStore que express-rate-limit usa por defecto, pero registrado: loadApp lo vacía entre tests sin reevaluar la app
jest.mock('express-rate-limit', () => {
    const actual = jest.requireActual<typeof ExpressRateLimit>('express-rate-limit');
    const { trackRateLimitStore } = jest.requireActual<typeof RateLimitStores>('./support/rate-limit-stores');
    const rateLimit = (options: Partial<ExpressRateLimit.Options> = {}): ExpressRateLimit.RateLimitRequestHandler =>
        actual.rateLimit({ ...options, store: options.store ?? trackRateLimitStore(new actual.MemoryStore()) });
    return { ...actual, __esModule: true, rateLimit, default: rateLimit };
});

// Una carga de módulos por archivo, no por test: con el caché frío y la máquina cargada llegó a ~5 s y no es lo que mide un test
const APP_PRELOAD_TIMEOUT_MS = 60_000;

// Los jest.mock de cada spec se registran después de la precarga de arriba: se descarta esa app y se vuelve a cargar con los
// mocks de la spec antes del primer test, para que ese costo no caiga dentro del timeout del test.
// El import() es dinámico porque tiene que cargar la app en el registro nuevo que deja resetModules.
beforeAll(async () => {
    jest.resetModules();
    await import('src/app');
}, APP_PRELOAD_TIMEOUT_MS);
