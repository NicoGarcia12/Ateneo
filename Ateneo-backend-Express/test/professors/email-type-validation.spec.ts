import { expectErrorResponse, loadApp, professorA, sendRequest } from '../support/fixtures';

// Un email que no es string (número, objeto, array) es un pedido mal formado: 400, no un 500 por romper al normalizarlo
const NOT_A_STRING: readonly unknown[] = [12345, { $ne: '' }, [professorA.email]];

const ENDPOINTS: ReadonlyArray<[string, (email: unknown) => object]> = [
    ['/professors/login', (email) => ({ email, password: professorA.password })],
    ['/professors/sign-up', (email) => ({ email, password: 'clave-nueva-123', firstName: 'Ana', lastName: 'Ejemplo' })],
    ['/professors/request-password-reset', (email) => ({ email })],
    ['/professors/verify-reset-code', (email) => ({ email, code: '123456' })],
    ['/professors/reset-password', (email) => ({ email, code: '123456', newPassword: 'clave-nueva-456' })],
    ['/professors/resend-verification', (email) => ({ email })]
];

describe('Email que no es un string', () => {
    it.each(ENDPOINTS)('POST %s responde 400 con un mensaje que menciona el email', async (path, buildBody) => {
        const { app, db } = await loadApp();
        const professorsBefore = db.tables.professor.length;

        for (const email of NOT_A_STRING) {
            const response = await sendRequest(app, 'post', path, { body: buildBody(email) });

            expectErrorResponse(response, 400);
            expect(response.body.message).toMatch(/email/i);
        }
        expect(db.tables.professor).toHaveLength(professorsBefore);
    });
});
