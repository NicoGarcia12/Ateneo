import { IDS, NEW_STUDENT, expectErrorResponse, loadApp, newStudentExists, professorA, sendRequest, tokenFor } from '../support/fixtures';

// Igual a STUDENT_LOOKUP_MAX_REQUESTS de src/middlewares/rate-limiters.ts, que no se exporta
const STUDENT_LOOKUP_MAX_REQUESTS = 30;

describe('GET /students/by-dni/:dni', () => {
    it('devuelve solo { id, firstName, lastName, dni }, sin email ni teléfono, aunque el alumno sea de otro profesor', async () => {
        const { app, db } = await loadApp();
        db.patch('student', IDS.studentB, { email: 'martin@ateneo.test', phone: '1155550000' });

        const response = await sendRequest(app, 'get', '/students/by-dni/30000002', { token: tokenFor(professorA) });

        expect(response.status).toBe(200);
        expect(response.body).toEqual({ id: IDS.studentB, firstName: 'Martín', lastName: 'Alumno', dni: '30000002' });
    });

    it('cuenta todas las búsquedas, encuentren o no: la siguiente al cupo responde 429', async () => {
        const { app } = await loadApp();
        const token = tokenFor(professorA);

        for (let attempt = 0; attempt < STUDENT_LOOKUP_MAX_REQUESTS; attempt++) {
            const dni = attempt % 2 === 0 ? '30000002' : '99999999';
            expect((await sendRequest(app, 'get', `/students/by-dni/${dni}`, { token })).status).not.toBe(429);
        }

        expectErrorResponse(await sendRequest(app, 'get', '/students/by-dni/30000002', { token }), 429);
    });
});

describe('POST /students/add', () => {
    it('sin subjectId responde 400 y no crea al alumno', async () => {
        const { app, db } = await loadApp();

        const response = await sendRequest(app, 'post', '/students/add', {
            token: tokenFor(professorA),
            body: NEW_STUDENT
        });

        expectErrorResponse(response, 400);
        expect(newStudentExists(db)).toBe(false);
    });
});
