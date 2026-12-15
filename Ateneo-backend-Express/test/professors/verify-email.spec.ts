import type { Express } from 'express';
import type { Test } from 'supertest';
import type * as EmailService from 'src/utils/email-service';
import type { FakeDb } from '../support/fake-prisma';
import {
    expectDateWithin,
    expectRateLimitPolicy,
    expectVerificationDataCleared,
    hashVerificationToken,
    insertUnverifiedProfessor,
    newVerificationToken,
    unverifiedProfessor,
    verificationTokenFromEmail
} from '../support/email-verification';
import { expectErrorResponse, expectRateLimitedResponse, loadApp, sendRequest } from '../support/fixtures';

const mockSendEmail = jest.fn<Promise<void>, [EmailService.SendEmailParams]>();

jest.mock('src/utils/email-service', () => ({
    ...jest.requireActual<typeof EmailService>('src/utils/email-service'),
    sendEmail: mockSendEmail
}));

// Sin header Authorization en ningún caso: la ruta es pública
const verifyEmail = (app: Express, body: object): Test => sendRequest(app, 'post', '/professors/verify-email', { body });

const pendingProfessor = (db: FakeDb) => db.findById('professor', unverifiedProfessor.id);

const VERIFY_EMAIL_MAX_FAILED_ATTEMPTS = 20;

const failVerifications = async (app: Express, count: number): Promise<void> => {
    for (let attempt = 0; attempt < count; attempt++) {
        expect((await verifyEmail(app, { token: newVerificationToken() })).status).toBe(400);
    }
};

describe('POST /professors/verify-email', () => {
    it('es pública: con el token pendiente y sin sesión responde 200, marca el mail como verificado y borra los datos de verificación', async () => {
        const { app, db } = await loadApp();
        const token = insertUnverifiedProfessor(db);

        const before = Date.now();
        const response = await verifyEmail(app, { token });
        const after = Date.now();

        expect(response.status).toBe(200);
        expectDateWithin(pendingProfessor(db)?.['emailVerifiedAt'], before, after);
        expectVerificationDataCleared(pendingProfessor(db));
    });

    it('con el link del mail del sign-up el profesor pasa de 403 a entrar con su token de sesión', async () => {
        const { app } = await loadApp();
        const credentials = { email: 'nuevo@ateneo.test', password: 'clave-nueva-123' };
        await sendRequest(app, 'post', '/professors/sign-up', { body: { ...credentials, firstName: 'Nuevo', lastName: 'Profesor' } });
        const loginBeforeVerifying = await sendRequest(app, 'post', '/professors/login', { body: credentials });

        const verification = await verifyEmail(app, { token: verificationTokenFromEmail(mockSendEmail.mock.calls[0]?.[0]) });
        const login = await sendRequest(app, 'post', '/professors/login', { body: credentials });

        expect(loginBeforeVerifying.status).toBe(403);
        expect(verification.status).toBe(200);
        expect(login.status).toBe(200);
        expect(typeof login.body.data).toBe('string');
    });

    describe('límite de 20 tokens rechazados cada 15 minutos por IP', () => {
        it('pasado el cupo responde 429 aunque el token sea válido, y no verifica el mail', async () => {
            const { app, db } = await loadApp();
            const token = insertUnverifiedProfessor(db);
            await failVerifications(app, VERIFY_EMAIL_MAX_FAILED_ATTEMPTS);

            const response = await verifyEmail(app, { token });

            expectRateLimitedResponse(response);
            expectRateLimitPolicy(response, VERIFY_EMAIL_MAX_FAILED_ATTEMPTS, 15 * 60);
            expect(pendingProfessor(db)?.['emailVerifiedAt']).toBeNull();
        });

        it('una verificación exitosa no consume el cupo', async () => {
            const { app, db } = await loadApp();
            const token = insertUnverifiedProfessor(db);
            await failVerifications(app, VERIFY_EMAIL_MAX_FAILED_ATTEMPTS - 1);
            expect((await verifyEmail(app, { token })).status).toBe(200);

            expect((await verifyEmail(app, { token: newVerificationToken() })).status).toBe(400);
            expectRateLimitedResponse(await verifyEmail(app, { token: newVerificationToken() }));
        });
    });

    // Todos los rechazos son indistinguibles: no revelan si el token existió, venció o ya se usó
    describe('con un token que no sirve responde 400 con el mismo mensaje genérico y no verifica a nadie', () => {
        it.each<[string, (db: FakeDb, pendingToken: string) => object]>([
            ['inexistente', () => ({ token: newVerificationToken() })],
            [
                'vencido',
                (db, pendingToken) => {
                    db.patch('professor', unverifiedProfessor.id, { emailVerificationExpiresAt: new Date(Date.now() - 1000) });
                    return { token: pendingToken };
                }
            ],
            ['igual al hash guardado en vez del token del mail', (_db, pendingToken) => ({ token: hashVerificationToken(pendingToken) })],
            ['faltante', () => ({})],
            ['que no es un string', () => ({ token: 12345 })]
        ])('token %s', async (_description, buildBody) => {
            const { app, db } = await loadApp();
            const pendingToken = insertUnverifiedProfessor(db);
            const genericRejection = await verifyEmail(app, { token: newVerificationToken() });

            const response = await verifyEmail(app, buildBody(db, pendingToken));

            expectErrorResponse(response, 400);
            expect(response.body).toEqual(genericRejection.body);
            expect(pendingProfessor(db)?.['emailVerifiedAt']).toBeNull();
        });

        it('token ya usado', async () => {
            const { app, db } = await loadApp();
            const token = insertUnverifiedProfessor(db);
            const genericRejection = await verifyEmail(app, { token: newVerificationToken() });
            expect((await verifyEmail(app, { token })).status).toBe(200);

            const response = await verifyEmail(app, { token });

            expectErrorResponse(response, 400);
            expect(response.body).toEqual(genericRejection.body);
        });
    });
});
