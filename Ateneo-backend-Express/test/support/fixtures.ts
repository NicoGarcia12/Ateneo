import type { Express } from 'express';
import request, { Response, Test } from 'supertest';
import bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import type { FakeDb } from './fake-prisma';
import { TEST_JWT_SECRET } from './constants';

export type Role = 'PROFESSOR' | 'ADMIN';

export interface ProfessorFixture {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    role: Role;
}

export const professorA: ProfessorFixture = {
    id: 'professor-a',
    firstName: 'Ana',
    lastName: 'Pérez',
    email: 'ana@ateneo.test',
    password: 'clave-ana-123',
    role: 'PROFESSOR'
};

export const professorB: ProfessorFixture = {
    id: 'professor-b',
    firstName: 'Bruno',
    lastName: 'Gómez',
    email: 'bruno@ateneo.test',
    password: 'clave-bruno-123',
    role: 'PROFESSOR'
};

export const adminProfessor: ProfessorFixture = {
    id: 'professor-admin',
    firstName: 'Ada',
    lastName: 'Admin',
    email: 'admin@ateneo.test',
    password: 'clave-admin-123',
    role: 'ADMIN'
};

// subject-a, class-a, grade-a y student-a son de professorA; los "-b" de professorB; student-c no está en ninguna materia
export const IDS = {
    subjectA: 'subject-a',
    subjectB: 'subject-b',
    classA: 'class-a',
    classB: 'class-b',
    gradeA: 'grade-a',
    gradeB: 'grade-b',
    studentA: 'student-a',
    studentB: 'student-b',
    studentC: 'student-c'
} as const;

// Alumno que ningún test siembra: sirve para verificar que un alta rechazada no lo creó
export const NEW_STUDENT = { firstName: 'Nuevo', lastName: 'Alumno', dni: '30000009' } as const;

export const newStudentExists = (db: FakeDb): boolean => db.tables.student.some((student) => String(student['dni']) === NEW_STUDENT.dni);

export const LOGIN_FAILED_MESSAGE = 'No se pudo iniciar sesión. Por favor, verifica tus credenciales e inténtalo de nuevo';

// Costo bajo para que el hash no domine el tiempo de los tests; bcrypt.compare lee el costo del propio hash
export const BCRYPT_TEST_ROUNDS = 4;

// La migración de #55 marca como verificados a los profesores que ya existían: los del seed lo están desde antes de cada test
const SEEDED_EMAIL_VERIFIED_AT = new Date('2026-01-01T00:00:00.000Z');

const PROFESSORS = [professorA, professorB, adminProfessor].map((professor) => ({
    ...professor,
    passwordHash: bcrypt.hashSync(professor.password, BCRYPT_TEST_ROUNDS)
}));

export const insertSubject = (db: FakeDb, subject: { id: string; name: string; professorId: string }): void => {
    db.insert('subject', { ...subject, academicYear: 2026, institution: 'Instituto Ateneo', degree: 'Técnico Superior' });
};

export const seedDb = (db: FakeDb): void => {
    db.reset();

    for (const { passwordHash, ...professor } of PROFESSORS) {
        db.insert('professor', {
            ...professor,
            password: passwordHash,
            emailActivated: true,
            emailVerifiedAt: SEEDED_EMAIL_VERIFIED_AT,
            resetPasswordCode: null,
            resetPasswordCodeCreatedAt: null
        });
    }

    insertSubject(db, { id: IDS.subjectA, name: 'Matemática', professorId: professorA.id });
    insertSubject(db, { id: IDS.subjectB, name: 'Historia', professorId: professorB.id });

    const students = [
        { id: IDS.studentA, firstName: 'Lucía', dni: BigInt(30000001) },
        { id: IDS.studentB, firstName: 'Martín', dni: BigInt(30000002) },
        { id: IDS.studentC, firstName: 'Sofía', dni: BigInt(30000003) }
    ];
    for (const student of students) {
        db.insert('student', { ...student, lastName: 'Alumno', email: null, phone: null });
    }
    db.link(IDS.subjectA, IDS.studentA);
    db.link(IDS.subjectB, IDS.studentB);

    db.insert('class', { id: IDS.classA, date: new Date('2026-03-10T00:00:00.000Z'), description: 'Clase de A', subjectId: IDS.subjectA });
    db.insert('class', { id: IDS.classB, date: new Date('2026-03-10T00:00:00.000Z'), description: 'Clase de B', subjectId: IDS.subjectB });

    db.insert('grade', {
        id: IDS.gradeA,
        name: 'Parcial de A',
        type: 'Final',
        date: new Date('2026-04-01T00:00:00.000Z'),
        description: '',
        subjectId: IDS.subjectA
    });
    db.insert('grade', {
        id: IDS.gradeB,
        name: 'Parcial de B',
        type: 'Final',
        date: new Date('2026-04-01T00:00:00.000Z'),
        description: '',
        subjectId: IDS.subjectB
    });
};

export interface LoadedApp {
    app: Express;
    db: FakeDb;
}

// Los limitadores de #42 cuentan por IP en memoria: se vacían sus stores en vez de reevaluar la app con jest.resetModules(),
// que costaba ~300 ms de CPU por test y con la máquina cargada acercaba los tests al timeout de 5 s.
// Los import() son dinámicos para tomar los módulos del registro vigente: el setup y algunas specs llaman a jest.resetModules().
export const loadApp = async (): Promise<LoadedApp> => {
    const { fakeDb } = await import('./fake-prisma');
    const { resetRateLimitStores } = await import('./rate-limit-stores');
    seedDb(fakeDb);
    await resetRateLimitStores();
    const { default: app } = await import('src/app');
    return { app, db: fakeDb };
};

const tokenPayload = (professor: ProfessorFixture) => ({
    id: professor.id,
    firstName: professor.firstName,
    lastName: professor.lastName,
    email: professor.email,
    role: professor.role
});

export const tokenFor = (professor: ProfessorFixture, secret: string = TEST_JWT_SECRET): string =>
    jwt.sign(tokenPayload(professor), secret, { expiresIn: '1h' });

// iat fijado por el test en vez del reloj; el vencimiento se cuenta desde ese iat
export const tokenIssuedAt = (professor: ProfessorFixture, issuedAtSeconds: number): string =>
    jwt.sign({ ...tokenPayload(professor), iat: issuedAtSeconds }, TEST_JWT_SECRET, { expiresIn: '1h' });

export const expiredTokenFor = (professor: ProfessorFixture): string =>
    jwt.sign({ ...tokenPayload(professor), exp: Math.floor(Date.now() / 1000) - 60 }, TEST_JWT_SECRET);

export const unsignedTokenFor = (professor: ProfessorFixture): string => {
    const encode = (value: object): string => Buffer.from(JSON.stringify(value)).toString('base64url');
    return `${encode({ alg: 'none', typ: 'JWT' })}.${encode(tokenPayload(professor))}.`;
};

export type HttpMethod = 'get' | 'post' | 'put' | 'delete';

export interface RequestOptions {
    token?: string;
    // Header Authorization literal, para probar formatos inválidos
    authorization?: string;
    body?: object;
    // IP del cliente vía X-Forwarded-For: solo la toma una app cargada con TRUST_PROXY (ver los specs de limitadores de #69)
    forwardedFor?: string;
}

export const sendRequest = (app: Express, method: HttpMethod, path: string, options: RequestOptions = {}): Test => {
    let pending = request(app)[method](path);
    const authorization = options.authorization ?? (options.token === undefined ? undefined : `Bearer ${options.token}`);
    if (authorization !== undefined) pending = pending.set('Authorization', authorization);
    if (options.forwardedFor !== undefined) pending = pending.set('X-Forwarded-For', options.forwardedFor);
    return options.body === undefined ? pending : pending.send(options.body);
};

export const expectErrorResponse = (response: Response, status: 400 | 401 | 403 | 404 | 429): void => {
    expect(response.status).toBe(status);
    expect(response.body).toEqual({ status, message: expect.any(String) });
    expect(String(response.body.message).trim()).not.toBe('');
};

// Formato de los limitadores de #62: { status, message } con los headers estándar draft-8 y Retry-After, sin los X-RateLimit-* viejos
export const expectRateLimitedResponse = (response: Response): void => {
    expectErrorResponse(response, 429);
    expect(response.headers).toEqual(
        expect.objectContaining({
            ratelimit: expect.any(String),
            'ratelimit-policy': expect.any(String),
            'retry-after': expect.any(String)
        })
    );
    expect(response.headers).not.toHaveProperty('x-ratelimit-limit');
};

// Con isolatedModules, importar una constante que la implementación no exporta da undefined y no un error: un for con ese
// tope no itera y el test pasaría o fallaría por otra razón
export const expectExportedLimits = (limits: Record<string, number>): void => {
    for (const [name, value] of Object.entries(limits)) {
        if (!Number.isInteger(value) || value < 1) {
            throw new Error(`${name} tiene que exportarse como entero positivo (llegó ${String(value)})`);
        }
    }
};
