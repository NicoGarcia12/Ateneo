import type { Express } from 'express';
import type { Response, Test } from 'supertest';
import type * as EmailService from 'src/utils/email-service';
import { MAX_RESET_CODE_ATTEMPTS, RESET_REQUEST_COOLDOWN_MS } from 'src/utils/generate-reset-password-code';
import type { FakeDb, Row } from '../support/fake-prisma';
import { expectExportedLimits, loadApp, professorA, sendRequest } from '../support/fixtures';

// El pedido de un código nuevo manda el mail: el envío real saldría por la red
jest.mock('src/utils/email-service', () => ({
    ...jest.requireActual<typeof EmailService>('src/utils/email-service'),
    sendEmail: jest.fn(async () => undefined)
}));

// Cada intento llega desde otra IP (la app la toma de X-Forwarded-For con un proxy de confianza): así el limitador por IP
// de #62 no corta antes y lo que se prueba es el contador del código en la base, que frena también a quien rota IPs.
// Se setea antes de que el setup cargue la app en su beforeAll.
process.env['TRUST_PROXY'] = '1';

const RESET_CODE = '123456';
const WRONG_CODE = '000000';
const NEW_PASSWORD = 'clave-nueva-456';

type CodeAttempt = (app: Express, code: string, ip: string) => Test;

const verifyCode: CodeAttempt = (app, code, ip) =>
    sendRequest(app, 'post', '/professors/verify-reset-code', { body: { email: professorA.email, code }, forwardedFor: ip });

const resetPassword: CodeAttempt = (app, code, ip) =>
    sendRequest(app, 'post', '/professors/reset-password', {
        body: { email: professorA.email, code, newPassword: NEW_PASSWORD },
        forwardedFor: ip
    });

// Una IP de TEST-NET-3 distinta por intento
const attemptIp = (attempt: number): string => `203.0.113.${attempt + 1}`;

const giveProfessorAResetCode = (db: FakeDb, fields: Row = {}): void => {
    db.patch('professor', professorA.id, { resetPasswordCode: RESET_CODE, resetPasswordCodeCreatedAt: new Date(), ...fields });
};

// Todos los fallidos responden como un código incorrecto; devuelve el primero, el de un código todavía vigente
const failAttempts = async (attempt: CodeAttempt, app: Express, count: number, firstAttempt = 0): Promise<Response> => {
    const responses: Response[] = [];
    for (let index = firstAttempt; index < firstAttempt + count; index++) {
        const response = await attempt(app, WRONG_CODE, attemptIp(index));
        expect(response.status).toBe(401);
        responses.push(response);
    }
    const [first] = responses;
    if (!first) throw new Error('failAttempts necesita al menos un intento');
    return first;
};

const CLEARED_RESET_FIELDS = { resetPasswordCode: null, resetPasswordCodeCreatedAt: null, resetPasswordCodeFailedAttempts: 0 };

// Latencia del Prisma en memoria para que los pedidos simultáneos se intercalen
const CONCURRENT_LATENCY_MS = 20;
const CONCURRENT_ATTEMPTS = 10;

// Import dinámico: el setup reinicia el registro de módulos y la app usa el mock de ese registro, no el del import estático
const sendEmailMock = async (): Promise<jest.MockedFunction<typeof EmailService.sendEmail>> =>
    jest.mocked((await import('src/utils/email-service')).sendEmail);

beforeEach(() => {
    expectExportedLimits({ MAX_RESET_CODE_ATTEMPTS, RESET_REQUEST_COOLDOWN_MS });
});

describe.each<[string, CodeAttempt]>([
    ['POST /professors/verify-reset-code', verifyCode],
    ['POST /professors/reset-password', resetPassword]
])('Código de reseteo: intentos fallidos en %s', (_route, attempt) => {
    it('por debajo del tope cada fallido suma 1 al contador y el código correcto todavía funciona', async () => {
        const { app, db } = await loadApp();
        giveProfessorAResetCode(db);

        await failAttempts(attempt, app, MAX_RESET_CODE_ATTEMPTS - 1);

        expect(db.findById('professor', professorA.id)?.['resetPasswordCodeFailedAttempts']).toBe(MAX_RESET_CODE_ATTEMPTS - 1);
        expect((await attempt(app, RESET_CODE, attemptIp(MAX_RESET_CODE_ATTEMPTS))).status).toBe(200);
    });

    it('al llegar al tope el código correcto responde lo mismo que un código incorrecto', async () => {
        const { app, db } = await loadApp();
        giveProfessorAResetCode(db);
        const wrongCode = await failAttempts(attempt, app, MAX_RESET_CODE_ATTEMPTS);

        const response = await attempt(app, RESET_CODE, attemptIp(MAX_RESET_CODE_ATTEMPTS));

        expect(response.status).toBe(wrongCode.status);
        expect(response.body).toEqual(wrongCode.body);
    });

    it('al llegar al tope se borran el código y el contador, y se conserva su fecha para la espera entre pedidos', async () => {
        const { app, db } = await loadApp();
        giveProfessorAResetCode(db);
        const createdAt = db.findById('professor', professorA.id)?.['resetPasswordCodeCreatedAt'];

        await failAttempts(attempt, app, MAX_RESET_CODE_ATTEMPTS);

        expect(db.findById('professor', professorA.id)).toMatchObject({
            resetPasswordCode: null,
            resetPasswordCodeCreatedAt: createdAt,
            resetPasswordCodeFailedAttempts: 0
        });
    });
});

describe('Código de reseteo: verify-reset-code y reset-password suman al mismo contador', () => {
    it('fallidos repartidos entre las dos rutas invalidan el código al llegar al tope', async () => {
        const { app, db } = await loadApp();
        giveProfessorAResetCode(db);
        const verifyFailures = Math.ceil(MAX_RESET_CODE_ATTEMPTS / 2);
        const wrongCode = await failAttempts(verifyCode, app, verifyFailures);
        await failAttempts(resetPassword, app, MAX_RESET_CODE_ATTEMPTS - verifyFailures, verifyFailures);

        const response = await verifyCode(app, RESET_CODE, attemptIp(MAX_RESET_CODE_ATTEMPTS));

        expect(response.status).toBe(wrongCode.status);
        expect(response.body).toEqual(wrongCode.body);
    });
});

describe('Código de reseteo: pedidos simultáneos', () => {
    // Con un código incorrecto, comparado o no, la respuesta es el mismo 401: el único efecto visible de llegar a comparar es
    // el 200 del código correcto. Por eso todos los pedidos traen el código correcto.
    it(`de ${CONCURRENT_ATTEMPTS} verificaciones simultáneas desde IPs distintas, como mucho MAX_RESET_CODE_ATTEMPTS comparan el código`, async () => {
        const { app, db } = await loadApp();
        giveProfessorAResetCode(db);
        db.operationLatencyMs = CONCURRENT_LATENCY_MS;

        const responses = await Promise.all(
            Array.from({ length: CONCURRENT_ATTEMPTS }, (_, index) => verifyCode(app, RESET_CODE, attemptIp(index)))
        );

        const compared = responses.filter((response) => response.status === 200).length;
        expect(compared).toBeGreaterThan(0);
        expect(compared).toBeLessThanOrEqual(MAX_RESET_CODE_ATTEMPTS);
    });
});

describe('Código de reseteo: invalidar por fallidos no anula la espera entre pedidos', () => {
    it('después de llegar al tope, un pedido inmediato responde como uno normal sin mandar mail ni generar código', async () => {
        const { app, db } = await loadApp();
        giveProfessorAResetCode(db);
        await failAttempts(verifyCode, app, MAX_RESET_CODE_ATTEMPTS);

        const response = await sendRequest(app, 'post', '/professors/request-password-reset', { body: { email: professorA.email } });

        expect(response.status).toBe(200);
        expect(await sendEmailMock()).not.toHaveBeenCalled();
        expect(db.findById('professor', professorA.id)?.['resetPasswordCode']).toBeNull();
    });
});

describe('Código de reseteo: el contador vuelve a 0', () => {
    it('pedir un código nuevo (pasada la espera entre pedidos) reinicia el contador', async () => {
        const { app, db } = await loadApp();
        giveProfessorAResetCode(db, {
            resetPasswordCodeCreatedAt: new Date(Date.now() - RESET_REQUEST_COOLDOWN_MS - 1000),
            resetPasswordCodeFailedAttempts: MAX_RESET_CODE_ATTEMPTS - 1
        });

        const response = await sendRequest(app, 'post', '/professors/request-password-reset', { body: { email: professorA.email } });

        expect(response.status).toBe(200);
        expect(db.findById('professor', professorA.id)?.['resetPasswordCodeFailedAttempts']).toBe(0);
    });

    it('un reseteo exitoso limpia el código, su fecha y el contador', async () => {
        const { app, db } = await loadApp();
        giveProfessorAResetCode(db, { resetPasswordCodeFailedAttempts: MAX_RESET_CODE_ATTEMPTS - 1 });

        const response = await resetPassword(app, RESET_CODE, attemptIp(0));

        expect(response.status).toBe(200);
        expect(db.findById('professor', professorA.id)).toMatchObject(CLEARED_RESET_FIELDS);
    });
});
