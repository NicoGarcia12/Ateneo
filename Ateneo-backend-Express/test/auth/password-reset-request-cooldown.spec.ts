import type { Express } from 'express';
import type { Test } from 'supertest';
import type * as EmailService from 'src/utils/email-service';
import { RESET_REQUEST_COOLDOWN_MS } from 'src/utils/generate-reset-password-code';
import type { FakeDb } from '../support/fake-prisma';
import { expectExportedLimits, loadApp, professorA, sendRequest } from '../support/fixtures';

// El envío real saldría por la red: el test solo necesita saber si se intentó mandar el mail
jest.mock('src/utils/email-service', () => ({
    ...jest.requireActual<typeof EmailService>('src/utils/email-service'),
    sendEmail: jest.fn(async () => undefined)
}));

const PREVIOUS_CODE = '654321';
const WRITE_OPERATION = /^professor\.(create|createMany|update|updateMany|upsert|delete|deleteMany)$/;
// Latencia del Prisma en memoria para que los pedidos simultáneos se intercalen
const CONCURRENT_LATENCY_MS = 20;

const requestReset = (app: Express): Test =>
    sendRequest(app, 'post', '/professors/request-password-reset', { body: { email: professorA.email } });

const giveProfessorACodeCreatedAgo = (db: FakeDb, elapsedMs: number): Date => {
    const createdAt = new Date(Date.now() - elapsedMs);
    db.patch('professor', professorA.id, { resetPasswordCode: PREVIOUS_CODE, resetPasswordCodeCreatedAt: createdAt });
    return createdAt;
};

// Import dinámico: el setup reinicia el registro de módulos y la app usa el mock de ese registro, no el del import estático
const sendEmailMock = async (): Promise<jest.MockedFunction<typeof EmailService.sendEmail>> =>
    jest.mocked((await import('src/utils/email-service')).sendEmail);

describe('POST /professors/request-password-reset: espera entre pedidos del mismo mail', () => {
    beforeEach(() => {
        expectExportedLimits({ RESET_REQUEST_COOLDOWN_MS });
    });

    it('un segundo pedido enseguida responde lo mismo que el primero, sin mandar otro mail ni cambiar el código', async () => {
        const { app, db } = await loadApp();
        const first = await requestReset(app);
        const { resetPasswordCode, resetPasswordCodeCreatedAt } = db.findById('professor', professorA.id) ?? {};

        const second = await requestReset(app);

        expect(first.status).toBe(200);
        expect(second.status).toBe(first.status);
        expect(second.body).toEqual(first.body);
        expect(await sendEmailMock()).toHaveBeenCalledTimes(1);
        expect(db.findById('professor', professorA.id)).toMatchObject({ resetPasswordCode, resetPasswordCodeCreatedAt });
    });

    it('dentro de la espera no escribe en la base', async () => {
        const { app, db } = await loadApp();
        giveProfessorACodeCreatedAgo(db, RESET_REQUEST_COOLDOWN_MS - 1000);
        const callsBefore = db.calls.length;

        const response = await requestReset(app);

        expect(response.status).toBe(200);
        expect(db.calls.slice(callsBefore).filter((operation) => WRITE_OPERATION.test(operation))).toEqual([]);
    });

    it('pasada la espera genera un código nuevo y manda el mail', async () => {
        const { app, db } = await loadApp();
        const previousCreatedAt = giveProfessorACodeCreatedAgo(db, RESET_REQUEST_COOLDOWN_MS + 1000);

        const response = await requestReset(app);

        expect(response.status).toBe(200);
        expect(await sendEmailMock()).toHaveBeenCalledTimes(1);
        const createdAt = db.findById('professor', professorA.id)?.['resetPasswordCodeCreatedAt'];
        expect(createdAt instanceof Date && createdAt.getTime() > previousCreatedAt.getTime()).toBe(true);
    });

    it('dos pedidos simultáneos responden lo mismo y mandan un solo mail', async () => {
        const { app, db } = await loadApp();
        db.operationLatencyMs = CONCURRENT_LATENCY_MS;

        const [first, second] = await Promise.all([requestReset(app), requestReset(app)]);

        expect(first.status).toBe(200);
        expect(second.status).toBe(200);
        expect(second.body).toEqual(first.body);
        expect(await sendEmailMock()).toHaveBeenCalledTimes(1);
    });

    it('si falla el envío del mail se descarta el código: un reintento inmediato lo manda', async () => {
        const { app, db } = await loadApp();
        (await sendEmailMock()).mockRejectedValueOnce(new Error('Brevo no responde'));

        const failed = await requestReset(app);

        expect(failed.status).toBe(500);
        expect(db.findById('professor', professorA.id)).toMatchObject({ resetPasswordCode: null, resetPasswordCodeCreatedAt: null });

        const retry = await requestReset(app);

        expect(retry.status).toBe(200);
        expect(await sendEmailMock()).toHaveBeenCalledTimes(2);
        expect(db.findById('professor', professorA.id)?.['resetPasswordCode']).toMatch(/^\d{6}$/);
    });
});
