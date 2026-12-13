import type { FakeDb } from '../support/fake-prisma';
import {
    HttpMethod,
    IDS,
    NEW_STUDENT,
    expectErrorResponse,
    insertSubject,
    loadApp,
    newStudentExists,
    professorA,
    professorB,
    sendRequest,
    tokenFor
} from '../support/fixtures';

interface Target {
    path: string;
    body?: object;
}

interface OwnershipCase {
    resource: string;
    method: HttpMethod;
    foreign: Target;
    own: Target;
    ownStatus: number;
    // Verifica que el rechazo no dejó efectos sobre los datos de professorB
    foreignUntouched?: (db: FakeDb) => void;
}

const countWhere = (db: FakeDb, model: 'class' | 'grade' | 'studentGrade', field: string, value: string): number =>
    db.tables[model].filter((row) => row[field] === value).length;

// Segunda materia de professorA con student-a inscripto: el alumno queda en varias materias, todas propias
const enrollStudentAInSecondOwnSubject = (db: FakeDb): string => {
    const subjectId = 'subject-a2';
    insertSubject(db, { id: subjectId, name: 'Física', professorId: professorA.id });
    db.link(subjectId, IDS.studentA);
    return subjectId;
};

// professorA (dueño de los recursos "-a") pide los de professorB ("-b")
const CASES: OwnershipCase[] = [
    {
        resource: 'la materia',
        method: 'get',
        foreign: { path: `/subjects/${IDS.subjectB}` },
        own: { path: `/subjects/${IDS.subjectA}` },
        ownStatus: 200
    },
    {
        resource: 'la clase',
        method: 'get',
        foreign: { path: `/classes/${IDS.classB}` },
        own: { path: `/classes/${IDS.classA}` },
        ownStatus: 200
    },
    {
        resource: 'la nota',
        method: 'get',
        foreign: { path: `/grades/${IDS.gradeB}` },
        own: { path: `/grades/${IDS.gradeA}` },
        ownStatus: 200
    },
    {
        resource: 'el perfil del profesor',
        method: 'get',
        foreign: { path: `/professors/${professorB.id}` },
        own: { path: `/professors/${professorA.id}` },
        ownStatus: 200
    },
    {
        resource: 'las materias del profesor',
        method: 'get',
        foreign: { path: `/professors/${professorB.id}/subjects` },
        own: { path: `/professors/${professorA.id}/subjects` },
        ownStatus: 200
    },
    {
        resource: 'el alumno',
        method: 'get',
        foreign: { path: `/students/${IDS.studentB}` },
        own: { path: `/students/${IDS.studentA}` },
        ownStatus: 200
    },
    {
        resource: 'las clases de la materia',
        method: 'get',
        foreign: { path: `/classes/by-subject/${IDS.subjectB}` },
        own: { path: `/classes/by-subject/${IDS.subjectA}` },
        ownStatus: 200
    },
    {
        resource: 'las notas de la materia',
        method: 'get',
        foreign: { path: `/grades/by-subject/${IDS.subjectB}` },
        own: { path: `/grades/by-subject/${IDS.subjectA}` },
        ownStatus: 200
    },
    {
        resource: 'los alumnos de la materia',
        method: 'get',
        foreign: { path: `/students/by-subject/${IDS.subjectB}` },
        own: { path: `/students/by-subject/${IDS.subjectA}` },
        ownStatus: 200
    },
    {
        resource: 'la materia',
        method: 'put',
        foreign: { path: `/subjects/${IDS.subjectB}`, body: { name: 'Cambiada' } },
        own: { path: `/subjects/${IDS.subjectA}`, body: { name: 'Cambiada' } },
        ownStatus: 200,
        foreignUntouched: (db) => expect(db.findById('subject', IDS.subjectB)?.['name']).toBe('Historia')
    },
    {
        resource: 'la materia',
        method: 'delete',
        foreign: { path: `/subjects/${IDS.subjectB}` },
        own: { path: `/subjects/${IDS.subjectA}` },
        ownStatus: 200,
        foreignUntouched: (db) => expect(db.findById('subject', IDS.subjectB)).toBeDefined()
    },
    {
        resource: 'la clase',
        method: 'put',
        foreign: { path: `/classes/${IDS.classB}`, body: { description: 'Cambiada' } },
        own: { path: `/classes/${IDS.classA}`, body: { description: 'Cambiada' } },
        ownStatus: 200,
        foreignUntouched: (db) => expect(db.findById('class', IDS.classB)?.['description']).toBe('Clase de B')
    },
    {
        resource: 'la clase',
        method: 'delete',
        foreign: { path: `/classes/${IDS.classB}` },
        own: { path: `/classes/${IDS.classA}` },
        ownStatus: 200,
        foreignUntouched: (db) => expect(db.findById('class', IDS.classB)).toBeDefined()
    },
    {
        resource: 'una clase nueva en la materia',
        method: 'post',
        foreign: { path: '/classes/add', body: { date: '2026-05-20', subjectId: IDS.subjectB } },
        own: { path: '/classes/add', body: { date: '2026-05-20', subjectId: IDS.subjectA } },
        ownStatus: 201,
        foreignUntouched: (db) => expect(countWhere(db, 'class', 'subjectId', IDS.subjectB)).toBe(1)
    },
    {
        resource: 'la nota',
        method: 'put',
        foreign: { path: `/grades/${IDS.gradeB}`, body: { name: 'Cambiada' } },
        own: { path: `/grades/${IDS.gradeA}`, body: { name: 'Cambiada' } },
        ownStatus: 200,
        foreignUntouched: (db) => expect(db.findById('grade', IDS.gradeB)?.['name']).toBe('Parcial de B')
    },
    {
        resource: 'la nota',
        method: 'delete',
        foreign: { path: `/grades/${IDS.gradeB}` },
        own: { path: `/grades/${IDS.gradeA}` },
        ownStatus: 200,
        foreignUntouched: (db) => expect(db.findById('grade', IDS.gradeB)).toBeDefined()
    },
    {
        resource: 'una nota nueva en la materia',
        method: 'post',
        foreign: { path: '/grades/add', body: { name: 'TP', type: 'Final', date: '2026-06-01', subjectId: IDS.subjectB } },
        own: { path: '/grades/add', body: { name: 'TP', type: 'Final', date: '2026-06-01', subjectId: IDS.subjectA } },
        ownStatus: 201,
        foreignUntouched: (db) => expect(countWhere(db, 'grade', 'subjectId', IDS.subjectB)).toBe(1)
    },
    {
        resource: 'la nota de un alumno',
        method: 'post',
        foreign: { path: `/grades/${IDS.gradeB}/student/${IDS.studentB}`, body: { value: 8 } },
        own: { path: `/grades/${IDS.gradeA}/student/${IDS.studentA}`, body: { value: 8 } },
        ownStatus: 201,
        foreignUntouched: (db) => expect(countWhere(db, 'studentGrade', 'gradeId', IDS.gradeB)).toBe(0)
    },
    {
        resource: 'el perfil del profesor',
        method: 'put',
        // Con la contraseña correcta de cada uno: el rechazo tiene que venir de la pertenencia, no de la contraseña
        foreign: { path: `/professors/${professorB.id}`, body: { password: professorB.password, firstName: 'Cambiado' } },
        own: { path: `/professors/${professorA.id}`, body: { password: professorA.password, firstName: 'Cambiado' } },
        ownStatus: 200,
        foreignUntouched: (db) => expect(db.findById('professor', professorB.id)?.['firstName']).toBe(professorB.firstName)
    },
    {
        resource: 'el alumno',
        method: 'put',
        foreign: { path: `/students/${IDS.studentB}`, body: { firstName: 'Cambiado' } },
        own: { path: `/students/${IDS.studentA}`, body: { firstName: 'Cambiado' } },
        ownStatus: 200,
        foreignUntouched: (db) => expect(db.findById('student', IDS.studentB)?.['firstName']).toBe('Martín')
    },
    {
        resource: 'el alumno',
        method: 'delete',
        foreign: { path: `/students/${IDS.studentB}` },
        own: { path: `/students/${IDS.studentA}` },
        ownStatus: 200,
        foreignUntouched: (db) => expect(db.findById('student', IDS.studentB)).toBeDefined()
    },
    {
        resource: 'la inscripción de un alumno a la materia',
        method: 'post',
        foreign: { path: `/subjects/${IDS.subjectB}/add-student/${IDS.studentC}` },
        own: { path: `/subjects/${IDS.subjectA}/add-student/${IDS.studentC}` },
        ownStatus: 200,
        foreignUntouched: (db) => expect(db.studentIdsOf(IDS.subjectB)).toEqual([IDS.studentB])
    },
    {
        resource: 'la baja de un alumno de la materia',
        method: 'delete',
        foreign: { path: `/subjects/${IDS.subjectB}/remove-student/${IDS.studentB}` },
        own: { path: `/subjects/${IDS.subjectA}/remove-student/${IDS.studentA}` },
        ownStatus: 200,
        foreignUntouched: (db) => expect(db.studentIdsOf(IDS.subjectB)).toEqual([IDS.studentB])
    },
    {
        resource: 'un alumno nuevo dentro de la materia',
        method: 'post',
        foreign: { path: `/students/add?subjectId=${IDS.subjectB}`, body: NEW_STUDENT },
        own: { path: `/students/add?subjectId=${IDS.subjectA}`, body: NEW_STUDENT },
        ownStatus: 201,
        foreignUntouched: (db) => {
            expect(db.studentIdsOf(IDS.subjectB)).toEqual([IDS.studentB]);
            expect(newStudentExists(db)).toBe(false);
        }
    }
];

describe('Pertenencia: un profesor solo accede a sus propios recursos', () => {
    describe.each(CASES)('$method $resource', ({ method, foreign, own, ownStatus, foreignUntouched }) => {
        it(`de otro profesor (${foreign.path}) responde 403 { status, message }`, async () => {
            const { app, db } = await loadApp();

            const response = await sendRequest(app, method, foreign.path, { token: tokenFor(professorA), body: foreign.body });

            expectErrorResponse(response, 403);
            foreignUntouched?.(db);
        });

        it(`propio (${own.path}) responde ${ownStatus}`, async () => {
            const { app } = await loadApp();

            const response = await sendRequest(app, method, own.path, { token: tokenFor(professorA), body: own.body });

            expect(response.status).toBe(ownStatus);
        });
    });

    it('POST /subjects/add no crea una materia a nombre de otro profesor', async () => {
        const { app, db } = await loadApp();

        await sendRequest(app, 'post', `/subjects/add?professorId=${professorB.id}`, {
            token: tokenFor(professorA),
            body: { name: 'Ajena', academicYear: 2026, institution: 'Instituto Ateneo', degree: 'Técnico Superior' }
        });

        expect(db.tables.subject.filter((subject) => subject['professorId'] === professorB.id).map((subject) => subject['id'])).toEqual([
            IDS.subjectB
        ]);
    });
});

describe('GET /professors/by-email/:email', () => {
    it('con un email ajeno responde el mismo 403 esté registrado o no, sin revelar qué emails existen', async () => {
        const { app } = await loadApp();
        const token = tokenFor(professorA);

        const registered = await sendRequest(app, 'get', `/professors/by-email/${professorB.email}`, { token });
        const unregistered = await sendRequest(app, 'get', '/professors/by-email/nadie@ateneo.test', { token });

        expectErrorResponse(registered, 403);
        expect(unregistered.status).toBe(403);
        expect(unregistered.body).toEqual(registered.body);
    });

    it('con su propio email escrito con otras mayúsculas responde 200 con su perfil', async () => {
        const { app } = await loadApp();

        const response = await sendRequest(app, 'get', `/professors/by-email/${professorA.email.toUpperCase()}`, {
            token: tokenFor(professorA)
        });

        expect(response.status).toBe(200);
        expect(response.body.id).toBe(professorA.id);
    });
});

describe('PUT /students/:studentId según las materias del alumno', () => {
    it('alumno en una materia propia y en una ajena responde 403 y no cambia', async () => {
        const { app, db } = await loadApp();
        db.link(IDS.subjectB, IDS.studentA);

        const response = await sendRequest(app, 'put', `/students/${IDS.studentA}`, {
            token: tokenFor(professorA),
            body: { firstName: 'Cambiado' }
        });

        expectErrorResponse(response, 403);
        expect(db.findById('student', IDS.studentA)?.['firstName']).toBe('Lucía');
    });

    it('alumno en varias materias, todas propias, responde 200 y se actualiza', async () => {
        const { app, db } = await loadApp();
        enrollStudentAInSecondOwnSubject(db);

        const response = await sendRequest(app, 'put', `/students/${IDS.studentA}`, {
            token: tokenFor(professorA),
            body: { firstName: 'Cambiado' }
        });

        expect(response.status).toBe(200);
        expect(db.findById('student', IDS.studentA)?.['firstName']).toBe('Cambiado');
    });
});

describe('DELETE /students/:studentId según las materias del alumno', () => {
    it('alumno en una materia propia y en una ajena responde 403 y queda intacto en ambas', async () => {
        const { app, db } = await loadApp();
        db.link(IDS.subjectB, IDS.studentA);

        const response = await sendRequest(app, 'delete', `/students/${IDS.studentA}`, { token: tokenFor(professorA) });

        expectErrorResponse(response, 403);
        expect(db.findById('student', IDS.studentA)).toBeDefined();
        expect(db.studentIdsOf(IDS.subjectA)).toEqual([IDS.studentA]);
        expect(db.studentIdsOf(IDS.subjectB)).toEqual([IDS.studentB, IDS.studentA]);
    });

    it('alumno en varias materias, todas propias, se borra', async () => {
        const { app, db } = await loadApp();
        const secondOwnSubject = enrollStudentAInSecondOwnSubject(db);

        const response = await sendRequest(app, 'delete', `/students/${IDS.studentA}`, { token: tokenFor(professorA) });

        expect(response.status).toBe(200);
        expect(db.findById('student', IDS.studentA)).toBeUndefined();
        expect(db.studentIdsOf(secondOwnSubject)).toEqual([]);
    });
});

describe('Recursos inexistentes', () => {
    it.each([
        ['la materia', '/subjects/inexistente'],
        ['la clase', '/classes/inexistente'],
        ['la nota', '/grades/inexistente'],
        ['el alumno', '/students/inexistente']
    ])('GET de %s inexistente (%s) responde 404 { status, message }', async (_resource, path) => {
        const { app } = await loadApp();

        const response = await sendRequest(app, 'get', path, { token: tokenFor(professorA) });

        expectErrorResponse(response, 404);
    });
});

describe('Ids de recurso repetidos', () => {
    it('POST /students/add con ?subjectId repetido (propia y ajena) responde 400 y no crea al alumno', async () => {
        const { app, db } = await loadApp();

        const response = await sendRequest(app, 'post', `/students/add?subjectId=${IDS.subjectA}&subjectId=${IDS.subjectB}`, {
            token: tokenFor(professorA),
            body: NEW_STUDENT
        });

        expectErrorResponse(response, 400);
        expect(newStudentExists(db)).toBe(false);
    });

    it('POST /classes/add con subjectId como array en el body responde 400 y no crea la clase', async () => {
        const { app, db } = await loadApp();

        const response = await sendRequest(app, 'post', '/classes/add', {
            token: tokenFor(professorA),
            body: { date: '2026-05-20', subjectId: [IDS.subjectA, IDS.subjectB] }
        });

        expectErrorResponse(response, 400);
        expect(db.tables.class).toHaveLength(2);
    });
});
