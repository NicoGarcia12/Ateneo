import { loadApp, sendRequest } from './support/fixtures';

// Mayor `limit` entre los limitadores de src/middlewares/rate-limiters.ts (studentLookupLimiter), que no se exporta
const LARGEST_RATE_LIMIT = 30;

// Render lo llama cada pocos segundos mientras el servicio está despierto: si consultara la base, Neon nunca se suspendería
describe('GET /health', () => {
    it('responde 200 con { status: "ok" } sin token', async () => {
        const { app } = await loadApp();

        const response = await sendRequest(app, 'get', '/health');

        expect(response.status).toBe(200);
        expect(response.body).toEqual({ status: 'ok' });
    });

    it('no hace ninguna llamada a Prisma', async () => {
        const { app, db } = await loadApp();
        const callsBefore = db.calls.length;

        const response = await sendRequest(app, 'get', '/health');

        expect(response.status).toBe(200);
        expect(db.calls.slice(callsBefore)).toEqual([]);
    });

    // Todos los limitadores de la app emiten los headers draft-8 (RateLimit y RateLimit-Policy): si falta el header, ninguno contó el request
    it('no pasa por ningún limitador aunque se llame más veces que el mayor cupo', async () => {
        const { app } = await loadApp();

        for (let attempt = 0; attempt <= LARGEST_RATE_LIMIT; attempt++) {
            const response = await sendRequest(app, 'get', '/health');

            expect(response.status).toBe(200);
            expect(response.headers).not.toHaveProperty('ratelimit');
            expect(response.headers).not.toHaveProperty('ratelimit-policy');
        }
    });
});
