import type { Express } from 'express';
import type { Test } from 'supertest';
import { LOGIN_IP_MAX_FAILURES } from 'src/middlewares/rate-limiters';
import {
    ProfessorFixture,
    expectErrorResponse,
    expectExportedLimits,
    expectRateLimitedResponse,
    loadApp,
    professorA,
    professorB,
    sendRequest,
    tokenFor
} from '../support/fixtures';

// La app toma la IP de X-Forwarded-For con un proxy de confianza, como en Render: así cada test elige desde qué IP llega.
// Se setea antes de que el setup cargue la app en su beforeAll.
process.env['TRUST_PROXY'] = '1';

// Igual a PASSWORD_MAX_FAILED_ATTEMPTS de src/middlewares/rate-limiters.ts, que no se exporta
const PASSWORD_MAX_FAILED_ATTEMPTS = 5;

const WRONG_PASSWORD = 'clave-incorrecta';
const CLIENT_IP = '198.51.100.7';
const OTHER_IP = '198.51.100.8';

const login = (app: Express, email: string, password: string, ip = CLIENT_IP): Test =>
    sendRequest(app, 'post', '/professors/login', { body: { email, password }, forwardedFor: ip });

const failLogins = async (app: Express, emails: string[], ip = CLIENT_IP): Promise<void> => {
    for (const email of emails) {
        expect((await login(app, email, WRONG_PASSWORD, ip)).status).toBe(401);
    }
};

const updateProfile = (app: Express, professor: ProfessorFixture, password: string, ip = CLIENT_IP): Test =>
    sendRequest(app, 'put', `/professors/${professor.id}`, {
        token: tokenFor(professor),
        body: { password, firstName: 'Cambiado' },
        forwardedFor: ip
    });

const failUpdates = async (app: Express, professor: ProfessorFixture, ip = CLIENT_IP): Promise<void> => {
    for (let attempt = 0; attempt < PASSWORD_MAX_FAILED_ATTEMPTS; attempt++) {
        expect((await updateProfile(app, professor, WRONG_PASSWORD, ip)).status).toBe(400);
    }
};

const professorAFailures = (): string[] => Array<string>(PASSWORD_MAX_FAILED_ATTEMPTS).fill(professorA.email);

describe('POST /professors/login: cupo de fallidos por IP + mail', () => {
    it('agotado el cupo de un mail, ese mail responde 429 y otro profesor desde la misma IP entra con su contraseña', async () => {
        const { app } = await loadApp();
        await failLogins(app, professorAFailures());

        expectRateLimitedResponse(await login(app, professorA.email, professorA.password));
        expect((await login(app, professorB.email, professorB.password)).status).toBe(200);
    });

    it('el mismo mail con otras mayúsculas o espacios cuenta en el mismo cupo', async () => {
        const { app } = await loadApp();
        const upper = professorA.email.toUpperCase();
        const variants = [
            professorA.email,
            upper,
            `  ${professorA.email} `,
            `\t${upper}`,
            `${upper.slice(0, 3)}${professorA.email.slice(3)} `
        ];
        expect(variants).toHaveLength(PASSWORD_MAX_FAILED_ATTEMPTS);
        await failLogins(app, variants);

        expectRateLimitedResponse(await login(app, ` ${upper}  `, professorA.password));
    });

    it('el mismo mail desde otra IP conserva su cupo', async () => {
        const { app } = await loadApp();
        await failLogins(app, professorAFailures());

        expect((await login(app, professorA.email, professorA.password, OTHER_IP)).status).toBe(200);
    });

    // ipKeyGenerator agrupa las IPv6 por /56: rotar direcciones dentro del mismo bloque no da cupo nuevo
    it('las IPv6 de la misma /56 comparten el cupo de un mail pero no el de otros mails', async () => {
        const { app } = await loadApp();
        await failLogins(app, professorAFailures(), '2001:db8:abcd:1200::1');

        expectRateLimitedResponse(await login(app, professorA.email, professorA.password, '2001:db8:abcd:12ff::2'));
        expect((await login(app, professorB.email, professorB.password, '2001:db8:abcd:12ff::2')).status).toBe(200);
    });

    it('un email que no es texto no rompe el limitador: responde el 400 de validación', async () => {
        const { app } = await loadApp();

        const response = await sendRequest(app, 'post', '/professors/login', {
            body: { email: 12345, password: WRONG_PASSWORD },
            forwardedFor: CLIENT_IP
        });

        expectErrorResponse(response, 400);
    });
});

describe('POST /professors/login: tope global de fallidos por IP', () => {
    const distinctEmails = (count: number): string[] => Array.from({ length: count }, (_, index) => `desconocido-${index}@ateneo.test`);

    beforeEach(() => {
        expectExportedLimits({ LOGIN_IP_MAX_FAILURES });
    });

    it('con un fallido menos que el tope, repartido entre mails, el login correcto entra', async () => {
        const { app } = await loadApp();
        await failLogins(app, distinctEmails(LOGIN_IP_MAX_FAILURES - 1));

        expect((await login(app, professorA.email, professorA.password)).status).toBe(200);
    });

    it('al llegar al tope la IP recibe 429 aunque cada mail tenga cupo', async () => {
        const { app } = await loadApp();
        await failLogins(app, distinctEmails(LOGIN_IP_MAX_FAILURES));

        expectRateLimitedResponse(await login(app, professorA.email, professorA.password));
    });
});

describe('PUT /professors/:professorId: cupo propio por IP + professorId, separado del login', () => {
    it('agotado el cupo del PUT, el PUT responde 429 y el login del mismo profesor desde la misma IP entra', async () => {
        const { app } = await loadApp();
        await failUpdates(app, professorA);

        expectRateLimitedResponse(await updateProfile(app, professorA, professorA.password));
        expect((await login(app, professorA.email, professorA.password)).status).toBe(200);
    });

    it('los fallidos del login no consumen el cupo del PUT', async () => {
        const { app } = await loadApp();
        await failLogins(app, professorAFailures());

        expect((await updateProfile(app, professorA, professorA.password)).status).toBe(200);
    });

    it('agotado el cupo de un profesor, otro profesor desde la misma IP edita su perfil', async () => {
        const { app } = await loadApp();
        await failUpdates(app, professorA);

        expect((await updateProfile(app, professorB, professorB.password)).status).toBe(200);
    });

    it('el mismo profesor desde otra IP conserva su cupo', async () => {
        const { app } = await loadApp();
        await failUpdates(app, professorA);

        expect((await updateProfile(app, professorA, professorA.password, OTHER_IP)).status).toBe(200);
    });
});
