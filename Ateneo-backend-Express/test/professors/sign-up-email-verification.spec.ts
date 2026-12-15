import type { Express } from 'express';
import type { Test } from 'supertest';
import { inspect } from 'util';
import type * as EmailService from 'src/utils/email-service';
import { EMAIL_VERIFICATION_TTL_MS } from 'src/utils/generate-email-verification-token';
import type { FakeDb, Row } from '../support/fake-prisma';
import {
    expectDateWithin,
    expectRateLimitPolicy,
    hashVerificationToken,
    insertUnverifiedProfessor,
    unverifiedProfessor,
    verificationTokenFromEmail
} from '../support/email-verification';
import { expectRateLimitedResponse, loadApp, professorA, sendRequest } from '../support/fixtures';

const mockSendEmail = jest.fn<Promise<void>, [EmailService.SendEmailParams]>();

jest.mock('src/utils/email-service', () => ({
    ...jest.requireActual<typeof EmailService>('src/utils/email-service'),
    sendEmail: mockSendEmail
}));

const NEW_PROFESSOR = { email: 'nuevo@ateneo.test', password: 'clave-nueva-123', firstName: 'Nuevo', lastName: 'Profesor' };

// 32 bytes en base64url sin relleno
const VERIFICATION_TOKEN_FORMAT = /^[A-Za-z0-9_-]{43}$/;

const signUp = (app: Express, body: object = NEW_PROFESSOR): Test => sendRequest(app, 'post', '/professors/sign-up', { body });

const findNewProfessor = (db: FakeDb): Row | undefined =>
    db.tables.professor.find((professor) => professor['email'] === NEW_PROFESSOR.email);

const sentEmails = (): EmailService.SendEmailParams[] => mockSendEmail.mock.calls.map(([params]) => params);

describe('POST /professors/sign-up: verificación del mail', () => {
    it('responde 201 con un mensaje y sin token de sesión', async () => {
        const { app } = await loadApp();

        const response = await signUp(app);

        expect(response.status).toBe(201);
        expect(typeof response.body.message).toBe('string');
        expect(String(response.body.message).trim()).not.toBe('');
        expect(response.body).not.toHaveProperty('data');
        // Un JWT empieza con el header {"alg"... en base64url
        expect(JSON.stringify(response.body)).not.toMatch(/eyJ/);
    });

    it('crea al profesor sin verificar y guarda solo el SHA-256 del token que manda por mail', async () => {
        const { app, db } = await loadApp();

        await signUp(app);

        const token = verificationTokenFromEmail(sentEmails()[0]);
        const professor = findNewProfessor(db);
        expect(professor).toMatchObject({ emailVerifiedAt: null, emailVerificationTokenHash: hashVerificationToken(token) });
        expect(Object.values(professor ?? {})).not.toContain(token);
    });

    it('el token vence a las EMAIL_VERIFICATION_TTL_MS (24 h) y queda registrada la fecha del envío', async () => {
        const { app, db } = await loadApp();

        const before = Date.now();
        await signUp(app);
        const after = Date.now();

        expect(EMAIL_VERIFICATION_TTL_MS).toBe(24 * 60 * 60 * 1000);
        const professor = findNewProfessor(db);
        expectDateWithin(professor?.['emailVerificationExpiresAt'], before, after, EMAIL_VERIFICATION_TTL_MS);
        expectDateWithin(professor?.['emailVerificationSentAt'], before, after);
    });

    it('manda un solo mail al email normalizado con el link ${URL_BASE}/verify-email?token= y un token de 32 bytes en base64url', async () => {
        const { app } = await loadApp();

        await signUp(app, { ...NEW_PROFESSOR, email: '  Nuevo@Ateneo.TEST ' });

        expect(sentEmails()).toHaveLength(1);
        expect(sentEmails()[0].to.map((recipient) => recipient.email)).toEqual([NEW_PROFESSOR.email]);
        expect(verificationTokenFromEmail(sentEmails()[0])).toMatch(VERIFICATION_TOKEN_FORMAT);
    });

    it('el token en claro no viaja en la respuesta', async () => {
        const { app } = await loadApp();

        const response = await signUp(app);

        const token = verificationTokenFromEmail(sentEmails()[0]);
        expect(JSON.stringify(response.body)).not.toContain(token);
    });

    it('si falla el envío del mail igual responde 201, deja al profesor pendiente y lo loguea sin el token', async () => {
        const { app, db } = await loadApp();
        mockSendEmail.mockRejectedValueOnce(new Error('Brevo no responde'));
        const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);

        const response = await signUp(app);

        expect(response.status).toBe(201);
        const token = verificationTokenFromEmail(sentEmails()[0]);
        expect(findNewProfessor(db)).toMatchObject({ emailVerifiedAt: null, emailVerificationTokenHash: hashVerificationToken(token) });
        expect(consoleErrorSpy).toHaveBeenCalled();
        const logged = consoleErrorSpy.mock.calls
            .flat()
            .map((argument) => inspect(argument))
            .join('\n');
        expect(logged).not.toContain(token);
    });

    // "<" ya lo rechaza la validación del sign-up; el resto de los caracteres especiales de HTML sí llegan al mail
    it('escapa el nombre en el HTML del mail en vez de insertarlo como marcado', async () => {
        const { app } = await loadApp();

        await signUp(app, { ...NEW_PROFESSOR, firstName: `O'Neil & "Hijos" >` });

        expect(sentEmails()).toHaveLength(1);
        const html = sentEmails()[0].htmlContent;
        expect(html).not.toContain(`O'Neil & "Hijos" >`);
        expect(html).toContain('O&#39;Neil &amp; &quot;Hijos&quot; &gt;');
    });

    it('tiene límite de 5 registros por hora por IP que cuenta todos los pedidos: el sexto responde 429 sin crear ni mandar mail', async () => {
        const { app, db } = await loadApp();
        const statuses: number[] = [];
        for (const email of ['uno@ateneo.test', 'dos@ateneo.test', 'tres@ateneo.test']) {
            statuses.push((await signUp(app, { ...NEW_PROFESSOR, email })).status);
        }
        statuses.push((await signUp(app, { ...NEW_PROFESSOR, email: professorA.email })).status);
        statuses.push((await signUp(app, { ...NEW_PROFESSOR, firstName: 'www.spam.test' })).status);

        const response = await signUp(app);

        expect(statuses).toEqual([201, 201, 201, 409, 400]);
        expectRateLimitedResponse(response);
        expectRateLimitPolicy(response, 5, 60 * 60);
        expect(findNewProfessor(db)).toBeUndefined();
        expect(mockSendEmail).toHaveBeenCalledTimes(3);
    });

    // Lo que pasa hoy con un mail ya registrado no cambia: ni mail nuevo ni token nuevo para el profesor existente
    it.each<[string, string, (db: FakeDb) => void]>([
        ['un profesor verificado', professorA.email, () => undefined],
        ['un profesor pendiente de verificar', unverifiedProfessor.email, (db) => void insertUnverifiedProfessor(db)]
    ])('con el email de %s responde 409 sin mandar mail ni tocar al profesor existente', async (_description, email, seed) => {
        const { app, db } = await loadApp();
        seed(db);
        const existingBefore = structuredClone(db.tables.professor.find((professor) => professor['email'] === email));

        const response = await signUp(app, { ...NEW_PROFESSOR, email });

        expect(response.status).toBe(409);
        expect(mockSendEmail).not.toHaveBeenCalled();
        expect(db.tables.professor.find((professor) => professor['email'] === email)).toEqual(existingBefore);
    });
});
