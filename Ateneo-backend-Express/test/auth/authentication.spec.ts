import * as jwt from 'jsonwebtoken';
import type * as EmailService from 'src/utils/email-service';
import { TEST_JWT_SECRET } from '../support/constants';
import {
    HttpMethod,
    IDS,
    LOGIN_FAILED_MESSAGE,
    adminProfessor,
    expectErrorResponse,
    expiredTokenFor,
    loadApp,
    professorA,
    sendRequest,
    tokenFor,
    unsignedTokenFor
} from '../support/fixtures';

// El sign-up manda el mail de verificación: sin el mock intentaría salir por la red
jest.mock('src/utils/email-service', () => ({
    ...jest.requireActual<typeof EmailService>('src/utils/email-service'),
    sendEmail: jest.fn(async () => undefined)
}));

// Ids inexistentes: sin el middleware ninguna de estas requests llega a efectos reales (PDF, emails) ni devuelve 401
const MISSING = 'inexistente';

const PROTECTED_ROUTES: Array<[HttpMethod, string]> = [
    ['get', `/professors/${MISSING}`],
    ['get', `/professors/by-email/${MISSING}@ateneo.test`],
    ['get', `/professors/${MISSING}/subjects`],
    ['put', `/professors/${MISSING}`],
    ['post', '/subjects/add'],
    ['get', `/subjects/${MISSING}`],
    ['post', `/subjects/${MISSING}/add-student/${MISSING}`],
    ['delete', `/subjects/${MISSING}/remove-student/${MISSING}`],
    ['post', `/subjects/${MISSING}/generate-academic-summary-pdf`],
    ['post', `/subjects/${MISSING}/send-academic-summary-email`],
    ['delete', `/subjects/${MISSING}`],
    ['put', `/subjects/${MISSING}`],
    ['get', `/students/${MISSING}`],
    ['post', '/students/add'],
    ['put', `/students/${MISSING}`],
    ['delete', `/students/${MISSING}`],
    ['get', `/students/by-subject/${MISSING}`],
    ['get', '/students/by-dni/99999999'],
    ['post', '/classes/add'],
    ['get', `/classes/by-subject/${MISSING}`],
    ['get', `/classes/${MISSING}`],
    ['put', `/classes/${MISSING}`],
    ['delete', `/classes/${MISSING}`],
    ['post', `/grades/${MISSING}/student/${MISSING}`],
    ['post', '/grades/add'],
    ['put', `/grades/${MISSING}`],
    ['get', `/grades/by-subject/${MISSING}`],
    ['get', `/grades/${MISSING}`],
    ['delete', `/grades/${MISSING}`]
];

describe('Autenticación: rutas protegidas', () => {
    it.each(PROTECTED_ROUTES)('%s %s sin token responde 401 { status, message }', async (method, path) => {
        const { app } = await loadApp();

        const response = await sendRequest(app, method, path, { body: {} });

        expectErrorResponse(response, 401);
    });

    describe.each<[string, () => string]>([
        ['firmado con otro secreto', () => `Bearer ${tokenFor(professorA, 'otro-secreto-que-no-es-el-del-servidor')}`],
        ['vencido', () => `Bearer ${expiredTokenFor(professorA)}`],
        ['sin firma (alg none)', () => `Bearer ${unsignedTokenFor(professorA)}`],
        ['malformado', () => 'Bearer esto-no-es-un-jwt'],
        ['válido pero sin el esquema Bearer', () => tokenFor(professorA)]
    ])('token %s', (_description, buildAuthorization) => {
        it('GET /subjects/:subjectId responde 401 aunque la materia sea del profesor del token', async () => {
            const { app } = await loadApp();

            const response = await sendRequest(app, 'get', `/subjects/${IDS.subjectA}`, { authorization: buildAuthorization() });

            expectErrorResponse(response, 401);
        });

        it('GET /professors/:professorId responde 401 aunque sea su propio perfil', async () => {
            const { app } = await loadApp();

            const response = await sendRequest(app, 'get', `/professors/${professorA.id}`, { authorization: buildAuthorization() });

            expectErrorResponse(response, 401);
        });

        it('PUT /students/:studentId responde 401 y no modifica al alumno', async () => {
            const { app, db } = await loadApp();

            const response = await sendRequest(app, 'put', `/students/${IDS.studentA}`, {
                authorization: buildAuthorization(),
                body: { firstName: 'Modificado' }
            });

            expectErrorResponse(response, 401);
            expect(db.findById('student', IDS.studentA)?.['firstName']).toBe('Lucía');
        });
    });
});

describe('Autenticación: el profesor del token tiene que existir', () => {
    it('un token vigente y bien firmado de un profesor borrado de la base responde 401', async () => {
        const { app, db } = await loadApp();
        const token = tokenFor(professorA);
        db.remove(
            'professor',
            db.tables.professor.filter((professor) => professor['id'] === professorA.id)
        );

        const response = await sendRequest(app, 'get', `/professors/${professorA.id}`, { token });

        expectErrorResponse(response, 401);
    });
});

describe('Autenticación: rutas públicas no exigen token', () => {
    it('POST /professors/login con credenciales válidas responde 200 con el token', async () => {
        const { app } = await loadApp();

        const response = await sendRequest(app, 'post', '/professors/login', {
            body: { email: professorA.email, password: professorA.password }
        });

        expect(response.status).toBe(200);
        expect(typeof response.body.data).toBe('string');
    });

    it('POST /professors/login con credenciales inválidas responde el 401 propio del login, no el de falta de token', async () => {
        const { app } = await loadApp();

        const response = await sendRequest(app, 'post', '/professors/login', {
            body: { email: professorA.email, password: 'clave-incorrecta' }
        });

        expect(response.status).toBe(401);
        expect(response.body.message).toBe(LOGIN_FAILED_MESSAGE);
    });

    it('POST /professors/sign-up registra al profesor', async () => {
        const { app, db } = await loadApp();

        const response = await sendRequest(app, 'post', '/professors/sign-up', {
            body: { email: 'nuevo@ateneo.test', password: 'clave-nueva-123', firstName: 'Nuevo', lastName: 'Profesor' }
        });

        expect(response.status).toBe(201);
        expect(db.tables.professor.some((professor) => professor['email'] === 'nuevo@ateneo.test')).toBe(true);
    });

    it('POST /professors/request-password-reset llega al controller (404 por email inexistente)', async () => {
        const { app } = await loadApp();

        const response = await sendRequest(app, 'post', '/professors/request-password-reset', { body: { email: 'nadie@ateneo.test' } });

        expect(response.status).toBe(404);
    });

    it('POST /professors/verify-reset-code llega al controller (404 por email inexistente)', async () => {
        const { app } = await loadApp();

        const response = await sendRequest(app, 'post', '/professors/verify-reset-code', {
            body: { email: 'nadie@ateneo.test', code: '123456' }
        });

        expect(response.status).toBe(404);
    });

    it('POST /professors/reset-password llega al controller (400 por contraseña corta)', async () => {
        const { app } = await loadApp();

        const response = await sendRequest(app, 'post', '/professors/reset-password', {
            body: { email: professorA.email, code: '123456', newPassword: '123' }
        });

        expect(response.status).toBe(400);
    });
});

describe('Login: el token emitido incluye el rol', () => {
    it.each([professorA, adminProfessor])('el token de $email trae id y role $role', async (professor) => {
        const { app } = await loadApp();

        const response = await sendRequest(app, 'post', '/professors/login', {
            body: { email: professor.email, password: professor.password }
        });

        expect(response.status).toBe(200);
        const payload = jwt.verify(response.body.data, TEST_JWT_SECRET) as jwt.JwtPayload;
        expect(payload).toMatchObject({ id: professor.id, role: professor.role });
    });

    it('el token emitido por el login es aceptado por una ruta protegida', async () => {
        const { app } = await loadApp();
        const login = await sendRequest(app, 'post', '/professors/login', {
            body: { email: professorA.email, password: professorA.password }
        });

        const response = await sendRequest(app, 'get', `/professors/${professorA.id}`, { token: login.body.data });

        expect(response.status).toBe(200);
        expect(response.body.id).toBe(professorA.id);
    });
});
