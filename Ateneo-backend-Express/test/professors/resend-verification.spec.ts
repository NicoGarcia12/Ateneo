import type { Express } from 'express';
import type { Test } from 'supertest';
import { inspect } from 'util';
import type * as EmailService from 'src/utils/email-service';
import { EMAIL_VERIFICATION_RESEND_COOLDOWN_MS, EMAIL_VERIFICATION_TTL_MS } from 'src/utils/generate-email-verification-token';
import type { FakeDb } from '../support/fake-prisma';
import {
    expectDateWithin,
    expectRateLimitPolicy,
    hashVerificationToken,
    insertUnverifiedProfessor,
    unverifiedProfessor,
    verificationTokenFromEmail
} from '../support/email-verification';
import { expectErrorResponse, expectRateLimitedResponse, loadApp, professorA, sendRequest } from '../support/fixtures';

const mockSendEmail = jest.fn<Promise<void>, [EmailService.SendEmailParams]>();

jest.mock('src/utils/email-service', () => ({
    ...jest.requireActual<typeof EmailService>('src/utils/email-service'),
    sendEmail: mockSendEmail
}));

const RESEND_MAX_REQUESTS = 5;
const RESEND_WINDOW_SECONDS = 60 * 60;

const UNKNOWN_EMAIL = 'nadie@ateneo.test';

// Segundo profesor pendiente, fuera del cooldown: da la respuesta del reenvío que sí manda mail, para comparar cuerpos
const OTHER_PENDING_PROFESSOR = { id: 'professor-pending-other', email: 'pendiente@ateneo.test' };

// Sin header Authorization en ningún caso: la ruta es pública
const resendVerification = (app: Express, email: string): Test =>
    sendRequest(app, 'post', '/professors/resend-verification', { body: { email } });

const pendingProfessor = (db: FakeDb) => db.findById('professor', unverifiedProfessor.id);

const sentEmails = (): EmailService.SendEmailParams[] => mockSendEmail.mock.calls.map(([params]) => params);

describe('POST /professors/resend-verification', () => {
    describe('a un profesor pendiente fuera del cooldown', () => {
        it('es pública: sin sesión responde 200 y manda un mail con un token nuevo cuyo hash reemplaza al anterior', async () => {
            const { app, db } = await loadApp();
            const previousToken = insertUnverifiedProfessor(db);

            const response = await resendVerification(app, unverifiedProfessor.email);

            expect(response.status).toBe(200);
            expect(sentEmails()).toHaveLength(1);
            expect(sentEmails()[0].to.map((recipient) => recipient.email)).toEqual([unverifiedProfessor.email]);
            const newToken = verificationTokenFromEmail(sentEmails()[0]);
            expect(newToken).not.toBe(previousToken);
            expect(pendingProfessor(db)).toMatchObject({
                emailVerifiedAt: null,
                emailVerificationTokenHash: hashVerificationToken(newToken)
            });
        });

        it('renueva el vencimiento a EMAIL_VERIFICATION_TTL_MS y la fecha del envío', async () => {
            const { app, db } = await loadApp();
            insertUnverifiedProfessor(db);

            const before = Date.now();
            await resendVerification(app, unverifiedProfessor.email);
            const after = Date.now();

            expectDateWithin(pendingProfessor(db)?.['emailVerificationExpiresAt'], before, after, EMAIL_VERIFICATION_TTL_MS);
            expectDateWithin(pendingProfessor(db)?.['emailVerificationSentAt'], before, after);
        });

        it('el token anterior deja de servir y el nuevo verifica el mail', async () => {
            const { app, db } = await loadApp();
            const previousToken = insertUnverifiedProfessor(db);
            await resendVerification(app, unverifiedProfessor.email);
            const newToken = verificationTokenFromEmail(sentEmails()[0]);

            const withPreviousToken = await sendRequest(app, 'post', '/professors/verify-email', { body: { token: previousToken } });
            const withNewToken = await sendRequest(app, 'post', '/professors/verify-email', { body: { token: newToken } });

            expectErrorResponse(withPreviousToken, 400);
            expect(withNewToken.status).toBe(200);
        });

        it('busca el email normalizado: con otras mayúsculas y espacios reenvía al profesor pendiente', async () => {
            const { app, db } = await loadApp();
            insertUnverifiedProfessor(db);

            await resendVerification(app, `  ${unverifiedProfessor.email.toUpperCase()} `);

            expect(sentEmails().map((email) => email.to.map((recipient) => recipient.email))).toEqual([[unverifiedProfessor.email]]);
        });

        it('reenvía cuando ya pasó exactamente EMAIL_VERIFICATION_RESEND_COOLDOWN_MS (60 s) desde el último envío', async () => {
            const { app, db } = await loadApp();
            insertUnverifiedProfessor(db, { emailVerificationSentAt: new Date(Date.now() - EMAIL_VERIFICATION_RESEND_COOLDOWN_MS) });

            await resendVerification(app, unverifiedProfessor.email);

            expect(EMAIL_VERIFICATION_RESEND_COOLDOWN_MS).toBe(60 * 1000);
            expect(sentEmails()).toHaveLength(1);
        });
    });

    // Mismo cuerpo que el reenvío que sí manda mail: la respuesta no revela si el email existe ni si está verificado
    describe('responde el mismo 200 genérico sin mandar mail ni tocar la base', () => {
        it.each<[string, string, (db: FakeDb) => void]>([
            ['un email que no está registrado', UNKNOWN_EMAIL, () => undefined],
            ['un profesor ya verificado', professorA.email, () => undefined],
            [
                'un profesor pendiente dentro del cooldown',
                unverifiedProfessor.email,
                (db) =>
                    void insertUnverifiedProfessor(db, {
                        emailVerificationSentAt: new Date(Date.now() - EMAIL_VERIFICATION_RESEND_COOLDOWN_MS + 5_000)
                    })
            ]
        ])('con %s', async (_description, email, seed) => {
            const { app, db } = await loadApp();
            seed(db);
            const professorsBefore = structuredClone(db.tables.professor);

            const response = await resendVerification(app, email);

            expect(response.status).toBe(200);
            expect(mockSendEmail).not.toHaveBeenCalled();
            expect(db.tables.professor).toEqual(professorsBefore);
            insertUnverifiedProfessor(db, OTHER_PENDING_PROFESSOR);
            const resendThatSendsEmail = await resendVerification(app, OTHER_PENDING_PROFESSOR.email);
            expect(mockSendEmail).toHaveBeenCalledTimes(1);
            expect(typeof response.body.message).toBe('string');
            expect(response.body).toEqual(resendThatSendsEmail.body);
        });
    });

    it('si falla el envío del mail igual responde el mismo 200 genérico y lo loguea sin el token', async () => {
        const { app, db } = await loadApp();
        insertUnverifiedProfessor(db);
        mockSendEmail.mockRejectedValueOnce(new Error('Brevo no responde'));
        const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);

        const response = await resendVerification(app, unverifiedProfessor.email);
        const unknownEmailResponse = await resendVerification(app, UNKNOWN_EMAIL);
        // El envío no se espera en el request: se espera acá a que su promesa termine antes de mirar el log
        await expect(mockSendEmail.mock.results[0]?.value).rejects.toThrow('Brevo no responde');

        expect(mockSendEmail).toHaveBeenCalledTimes(1);
        expect(response.status).toBe(200);
        expect(response.body).toEqual(unknownEmailResponse.body);
        expect(consoleErrorSpy).toHaveBeenCalled();
        const token = verificationTokenFromEmail(sentEmails()[0]);
        const logged = consoleErrorSpy.mock.calls
            .flat()
            .map((argument) => inspect(argument))
            .join('\n');
        expect(logged).not.toContain(token);
    });

    // Si la respuesta esperara al envío, la demora de Brevo distinguiría a los profesores pendientes de los emails desconocidos
    it('responde sin esperar a que termine el envío del mail', async () => {
        const { app, db } = await loadApp();
        insertUnverifiedProfessor(db);
        mockSendEmail.mockReturnValueOnce(new Promise<void>(() => undefined));

        const response = await resendVerification(app, unverifiedProfessor.email);

        expect(response.status).toBe(200);
        expect(mockSendEmail).toHaveBeenCalledTimes(1);
    });

    it('tiene límite de 5 pedidos por hora por IP que cuenta todos aunque respondan 200: el sexto responde 429 sin mandar mail', async () => {
        const { app, db } = await loadApp();
        insertUnverifiedProfessor(db);

        for (let attempt = 0; attempt < RESEND_MAX_REQUESTS; attempt++) {
            expect((await resendVerification(app, UNKNOWN_EMAIL)).status).toBe(200);
        }
        const response = await resendVerification(app, unverifiedProfessor.email);

        expectRateLimitedResponse(response);
        expectRateLimitPolicy(response, RESEND_MAX_REQUESTS, RESEND_WINDOW_SECONDS);
        expect(mockSendEmail).not.toHaveBeenCalled();
    });
});
