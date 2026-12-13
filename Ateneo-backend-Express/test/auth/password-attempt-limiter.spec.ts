import type { Express } from 'express';
import type { Test } from 'supertest';
import { expectErrorResponse, loadApp, professorA, professorB, sendRequest, tokenFor } from '../support/fixtures';

// Igual a PASSWORD_MAX_FAILED_ATTEMPTS de src/middlewares/rate-limiters.ts, que no se exporta
const PASSWORD_MAX_FAILED_ATTEMPTS = 5;

const WRONG_PASSWORD_UPDATE = { password: 'clave-incorrecta', firstName: 'Cambiado' };

const updateOwnProfileWithWrongPassword = (app: Express): Test =>
    sendRequest(app, 'put', `/professors/${professorA.id}`, { token: tokenFor(professorA), body: WRONG_PASSWORD_UPDATE });

describe('PUT /professors/:professorId: los rechazos de auth no consumen intentos de contraseña', () => {
    it.each<[string, 401 | 403, (app: Express) => Test]>([
        [
            'el perfil de otro profesor',
            403,
            (app) => sendRequest(app, 'put', `/professors/${professorB.id}`, { token: tokenFor(professorA), body: WRONG_PASSWORD_UPDATE })
        ],
        [
            'con un token inválido',
            401,
            (app) =>
                sendRequest(app, 'put', `/professors/${professorA.id}`, {
                    token: tokenFor(professorA, 'otro-secreto-que-no-es-el-del-servidor'),
                    body: WRONG_PASSWORD_UPDATE
                })
        ]
    ])(
        'después de varios PUT a %s (%i), el propio con clave incorrecta sigue dando 400 hasta agotar el cupo entero',
        async (_target, status, rejectedUpdate) => {
            const { app } = await loadApp();

            for (let attempt = 0; attempt <= PASSWORD_MAX_FAILED_ATTEMPTS; attempt++) {
                expectErrorResponse(await rejectedUpdate(app), status);
            }

            for (let attempt = 0; attempt < PASSWORD_MAX_FAILED_ATTEMPTS; attempt++) {
                expect((await updateOwnProfileWithWrongPassword(app)).status).toBe(400);
            }
            // El limitador está activo en esta app: los intentos propios sí consumen el cupo
            expect((await updateOwnProfileWithWrongPassword(app)).status).toBe(429);
        }
    );
});
