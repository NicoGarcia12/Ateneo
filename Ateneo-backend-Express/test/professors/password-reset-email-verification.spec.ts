import type { Express } from 'express';
import type { Test } from 'supertest';
import type { FakeDb } from '../support/fake-prisma';
import {
    expectDateWithin,
    expectVerificationDataCleared,
    insertUnverifiedProfessor,
    unverifiedProfessor
} from '../support/email-verification';
import { loadApp, professorA, sendRequest } from '../support/fixtures';

const RESET_CODE = '123456';
const NEW_PASSWORD = 'clave-nueva-456';

// El código llega a la casilla del email registrado: usarlo prueba que la casilla es de quien resetea
const insertUnverifiedProfessorWithResetCode = (db: FakeDb): void => {
    insertUnverifiedProfessor(db, { resetPasswordCode: RESET_CODE, resetPasswordCodeCreatedAt: new Date() });
};

const resetPassword = (app: Express, code: string): Test =>
    sendRequest(app, 'post', '/professors/reset-password', { body: { email: unverifiedProfessor.email, code, newPassword: NEW_PASSWORD } });

const pendingProfessor = (db: FakeDb) => db.findById('professor', unverifiedProfessor.id);

describe('POST /professors/reset-password de un profesor sin verificar el mail', () => {
    it('un reseteo exitoso marca el mail como verificado y borra los datos de verificación', async () => {
        const { app, db } = await loadApp();
        insertUnverifiedProfessorWithResetCode(db);

        const before = Date.now();
        const response = await resetPassword(app, RESET_CODE);
        const after = Date.now();

        expect(response.status).toBe(200);
        expectDateWithin(pendingProfessor(db)?.['emailVerifiedAt'], before, after);
        expectVerificationDataCleared(pendingProfessor(db));
    });

    it('después del reseteo el dueño del mail entra con la contraseña nueva', async () => {
        const { app, db } = await loadApp();
        insertUnverifiedProfessorWithResetCode(db);
        expect((await resetPassword(app, RESET_CODE)).status).toBe(200);

        const response = await sendRequest(app, 'post', '/professors/login', {
            body: { email: unverifiedProfessor.email, password: NEW_PASSWORD }
        });

        expect(response.status).toBe(200);
        expect(typeof response.body.data).toBe('string');
    });

    it('en una cuenta ya verificada conserva la fecha de verificación original', async () => {
        const { app, db } = await loadApp();
        db.patch('professor', professorA.id, { resetPasswordCode: RESET_CODE, resetPasswordCodeCreatedAt: new Date() });
        const verifiedAtBefore = db.findById('professor', professorA.id)?.['emailVerifiedAt'];

        const response = await sendRequest(app, 'post', '/professors/reset-password', {
            body: { email: professorA.email, code: RESET_CODE, newPassword: NEW_PASSWORD }
        });

        expect(response.status).toBe(200);
        expect(verifiedAtBefore).toBeInstanceOf(Date);
        expect(db.findById('professor', professorA.id)?.['emailVerifiedAt']).toEqual(verifiedAtBefore);
    });

    it('un reseteo con el código incorrecto no verifica el mail ni toca el token pendiente', async () => {
        const { app, db } = await loadApp();
        insertUnverifiedProfessorWithResetCode(db);
        const tokenHashBefore = pendingProfessor(db)?.['emailVerificationTokenHash'];

        const response = await resetPassword(app, '654321');

        expect(response.status).toBe(401);
        expect(pendingProfessor(db)).toMatchObject({ emailVerifiedAt: null, emailVerificationTokenHash: tokenHashBefore });
    });
});
