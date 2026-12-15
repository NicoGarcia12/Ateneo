import type * as EmailService from 'src/utils/email-service';
import { loadApp, professorA, sendRequest, tokenFor } from '../support/fixtures';

// El sign-up manda el mail de verificación: sin el mock intentaría salir por la red
jest.mock('src/utils/email-service', () => ({
    ...jest.requireActual<typeof EmailService>('src/utils/email-service'),
    sendEmail: jest.fn(async () => undefined)
}));

describe('Perfil del profesor', () => {
    it('GET /professors/:professorId no incluye el hash de la contraseña', async () => {
        const { app } = await loadApp();

        const response = await sendRequest(app, 'get', `/professors/${professorA.id}`, { token: tokenFor(professorA) });

        expect(response.status).toBe(200);
        expect(response.body.id).toBe(professorA.id);
        expect(response.body).not.toHaveProperty('password');
    });

    it("POST /professors/sign-up ignora un role: 'ADMIN' en el body y registra un PROFESSOR", async () => {
        const { app, db } = await loadApp();

        const response = await sendRequest(app, 'post', '/professors/sign-up', {
            body: { email: 'nuevo@ateneo.test', password: 'clave-nueva-123', firstName: 'Nuevo', lastName: 'Profesor', role: 'ADMIN' }
        });

        expect(response.status).toBe(201);
        expect(db.tables.professor.find((professor) => professor['email'] === 'nuevo@ateneo.test')?.['role']).toBe('PROFESSOR');
    });

    it("PUT /professors/:professorId aplica los cambios permitidos e ignora un role: 'ADMIN' en el body", async () => {
        const { app, db } = await loadApp();

        const response = await sendRequest(app, 'put', `/professors/${professorA.id}`, {
            token: tokenFor(professorA),
            body: { password: professorA.password, firstName: 'Ana María', role: 'ADMIN' }
        });

        expect(response.status).toBe(200);
        expect(db.findById('professor', professorA.id)).toMatchObject({ firstName: 'Ana María', role: 'PROFESSOR' });
    });
});
