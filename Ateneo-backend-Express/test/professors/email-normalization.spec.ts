import type { Express } from 'express';
import type { Test } from 'supertest';
import bcrypt from 'bcrypt';
import type * as EmailService from 'src/utils/email-service';
import type { FakeDb } from '../support/fake-prisma';
import { loadApp, professorA, sendRequest, tokenFor } from '../support/fixtures';

// El envío real saldría por la red: el sign-up y el happy path del pedido de reseteo solo necesitan que el envío no falle
jest.mock('src/utils/email-service', () => ({
    ...jest.requireActual<typeof EmailService>('src/utils/email-service'),
    sendEmail: jest.fn(async () => undefined)
}));

// PostgreSQL compara strings con mayúsculas: la app guarda y busca el email con trim() y en minúsculas
const PROFESSOR_A_EMAIL_TYPED_DIFFERENTLY = `  ${professorA.email.toUpperCase()} `;
const RESET_CODE = '123456';
const NEW_PASSWORD = 'clave-nueva-456';

const signUp = (app: Express, email: string): Test =>
    sendRequest(app, 'post', '/professors/sign-up', {
        body: { email, password: 'clave-nueva-123', firstName: 'Ana', lastName: 'Ejemplo' }
    });

const emailsAtExampleDomain = (db: FakeDb): string[] =>
    db.tables.professor.map((professor) => String(professor['email'])).filter((email) => /@example\.com\s*$/i.test(email));

const giveProfessorAResetCode = (db: FakeDb): void => {
    db.patch('professor', professorA.id, { resetPasswordCode: RESET_CODE, resetPasswordCodeCreatedAt: new Date() });
};

describe('Email del profesor sin distinguir mayúsculas', () => {
    it('POST /professors/sign-up guarda el email sin espacios y en minúsculas', async () => {
        const { app, db } = await loadApp();

        const response = await signUp(app, 'Ana@Example.COM ');

        expect(response.status).toBe(201);
        expect(emailsAtExampleDomain(db)).toEqual(['ana@example.com']);
    });

    it('un segundo sign-up con el mismo email en otras mayúsculas responde el mismo 409 que un email repetido y no crea otro profesor', async () => {
        const { app, db } = await loadApp();
        const exactDuplicate = await signUp(app, professorA.email);
        expect((await signUp(app, 'Ana@Example.COM ')).status).toBe(201);

        const response = await signUp(app, 'ANA@example.com');

        expect(exactDuplicate.status).toBe(409);
        expect(response.status).toBe(409);
        expect(response.body).toEqual(exactDuplicate.body);
        expect(emailsAtExampleDomain(db)).toHaveLength(1);
    });

    it('POST /professors/login acepta el email con otras mayúsculas y espacios', async () => {
        const { app } = await loadApp();

        const response = await sendRequest(app, 'post', '/professors/login', {
            body: { email: PROFESSOR_A_EMAIL_TYPED_DIFFERENTLY, password: professorA.password }
        });

        expect(response.status).toBe(200);
        expect(typeof response.body.data).toBe('string');
    });

    it('POST /professors/request-password-reset con el email en otras mayúsculas genera el código del profesor', async () => {
        const { app, db } = await loadApp();

        const response = await sendRequest(app, 'post', '/professors/request-password-reset', {
            body: { email: PROFESSOR_A_EMAIL_TYPED_DIFFERENTLY }
        });

        expect(response.status).toBe(200);
        expect(db.findById('professor', professorA.id)?.['resetPasswordCode']).toMatch(/^\d{6}$/);
    });

    it('POST /professors/verify-reset-code con el email en otras mayúsculas valida el código del profesor', async () => {
        const { app, db } = await loadApp();
        giveProfessorAResetCode(db);

        const response = await sendRequest(app, 'post', '/professors/verify-reset-code', {
            body: { email: PROFESSOR_A_EMAIL_TYPED_DIFFERENTLY, code: RESET_CODE }
        });

        expect(response.status).toBe(200);
        expect(response.body.data.valid).toBe(true);
    });

    it('POST /professors/reset-password con el email en otras mayúsculas cambia la contraseña del profesor', async () => {
        const { app, db } = await loadApp();
        giveProfessorAResetCode(db);

        const response = await sendRequest(app, 'post', '/professors/reset-password', {
            body: { email: PROFESSOR_A_EMAIL_TYPED_DIFFERENTLY, code: RESET_CODE, newPassword: NEW_PASSWORD }
        });

        expect(response.status).toBe(200);
        expect(bcrypt.compareSync(NEW_PASSWORD, String(db.findById('professor', professorA.id)?.['password']))).toBe(true);
    });

    it('PUT /professors/:professorId con email y firstName aplica firstName y no modifica el email guardado', async () => {
        const { app, db } = await loadApp();

        const response = await sendRequest(app, 'put', `/professors/${professorA.id}`, {
            token: tokenFor(professorA),
            body: { password: professorA.password, firstName: 'Ana María', email: 'otra@ateneo.test' }
        });

        expect(response.status).toBe(200);
        expect(db.findById('professor', professorA.id)).toMatchObject({ firstName: 'Ana María', email: professorA.email });
    });
});
