import type { Express } from 'express';
import * as jwt from 'jsonwebtoken';
import type { FakeDb } from '../support/fake-prisma';
import { TEST_JWT_SECRET } from '../support/constants';
import { expectErrorResponse, loadApp, professorA, sendRequest, tokenFor, tokenIssuedAt } from '../support/fixtures';

const SEVEN_DAYS_IN_SECONDS = 7 * 24 * 60 * 60;
const NEW_PASSWORD = 'clave-nueva-456';
const RESET_CODE = '123456';

const getOwnProfile = (app: Express, token: string) => sendRequest(app, 'get', `/professors/${professorA.id}`, { token });

const passwordChangedSecond = (db: FakeDb): number => {
    const changedAt = db.findById('professor', professorA.id)?.['passwordChangedAt'];
    if (!(changedAt instanceof Date)) throw new Error('El cambio de contraseña no registró passwordChangedAt');
    return Math.floor(changedAt.getTime() / 1000);
};

describe('Sesiones: vencimiento del token del login', () => {
    it('el token del login vence a los 7 días de emitido', async () => {
        const { app } = await loadApp();

        const response = await sendRequest(app, 'post', '/professors/login', {
            body: { email: professorA.email, password: professorA.password }
        });

        const payload = jwt.verify(response.body.data, TEST_JWT_SECRET) as jwt.JwtPayload;
        expect((payload.exp ?? 0) - (payload.iat ?? 0)).toBe(SEVEN_DAYS_IN_SECONDS);
    });
});

describe('Sesiones: un token emitido antes del último cambio de contraseña deja de valer', () => {
    // Cambio hace un minuto, a los 750 ms de ese segundo: iat tiene precisión de segundos y se compara con el segundo truncado
    describe.each<[string, number, 200 | 401]>([
        ['un segundo antes del cambio', -1, 401],
        ['en el mismo segundo del cambio', 0, 200],
        ['un segundo después del cambio', 1, 200]
    ])('token emitido %s', (_description, offsetSeconds, expectedStatus) => {
        it(`responde ${expectedStatus}`, async () => {
            const { app, db } = await loadApp();
            const changedSecond = Math.floor(Date.now() / 1000) - 60;
            db.patch('professor', professorA.id, { passwordChangedAt: new Date(changedSecond * 1000 + 750) });

            const response = await getOwnProfile(app, tokenIssuedAt(professorA, changedSecond + offsetSeconds));

            expect(response.status).toBe(expectedStatus);
        });
    });

    describe.each<[string, (app: Express, db: FakeDb) => Promise<number>]>([
        [
            'PUT /professors/:professorId',
            async (app) =>
                (
                    await sendRequest(app, 'put', `/professors/${professorA.id}`, {
                        token: tokenFor(professorA),
                        body: { password: professorA.password, resetPassword: NEW_PASSWORD }
                    })
                ).status
        ],
        [
            'POST /professors/reset-password',
            async (app, db) => {
                db.patch('professor', professorA.id, { resetPasswordCode: RESET_CODE, resetPasswordCodeCreatedAt: new Date() });
                const response = await sendRequest(app, 'post', '/professors/reset-password', {
                    body: { email: professorA.email, code: RESET_CODE, newPassword: NEW_PASSWORD }
                });
                return response.status;
            }
        ]
    ])('después de cambiar la contraseña con %s', (_route, changePassword) => {
        it('un token emitido antes del cambio responde 401', async () => {
            const { app, db } = await loadApp();
            expect(await changePassword(app, db)).toBe(200);

            const response = await getOwnProfile(app, tokenIssuedAt(professorA, passwordChangedSecond(db) - 1));

            expectErrorResponse(response, 401);
        });

        it('un token emitido en el mismo segundo del cambio sigue valiendo', async () => {
            const { app, db } = await loadApp();
            expect(await changePassword(app, db)).toBe(200);

            const response = await getOwnProfile(app, tokenIssuedAt(professorA, passwordChangedSecond(db)));

            expect(response.status).toBe(200);
        });
    });
});
