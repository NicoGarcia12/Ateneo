import type { Express } from 'express';
import type { Test } from 'supertest';
import type * as EmailService from 'src/utils/email-service';
import type { FakeDb, Row } from '../support/fake-prisma';
import { expectErrorResponse, loadApp, sendRequest } from '../support/fixtures';

const mockSendEmail = jest.fn<Promise<void>, [EmailService.SendEmailParams]>();

jest.mock('src/utils/email-service', () => ({
    ...jest.requireActual<typeof EmailService>('src/utils/email-service'),
    sendEmail: mockSendEmail
}));

const NEW_PROFESSOR = { email: 'nuevo@ateneo.test', password: 'clave-nueva-123', firstName: 'Nuevo', lastName: 'Profesor' };

const signUp = (app: Express, body: object): Test => sendRequest(app, 'post', '/professors/sign-up', { body });

const findNewProfessor = (db: FakeDb): Row | undefined =>
    db.tables.professor.find((professor) => professor['email'] === NEW_PROFESSOR.email);

const INVALID_NAMES: ReadonlyArray<[string, unknown]> = [
    ['que no es un string', 12345],
    ['un objeto', { $ne: '' }],
    ['solo espacios', '   '],
    ['de 51 caracteres', 'a'.repeat(51)],
    ['con un salto de línea en el medio', 'Ana\nMaría'],
    ['con un retorno de carro en el medio', 'Ana\rMaría'],
    ['con "<"', 'Ana <b>'],
    ['con una URL con esquema', 'https://spam.test'],
    ['con un esquema en el medio', 'Ana ftp://spam.test'],
    ['con www.', 'Visitá WWW.spam.test']
];

describe('POST /professors/sign-up: validación del nombre y el apellido', () => {
    describe.each<[string, 'firstName' | 'lastName', RegExp]>([
        ['el nombre', 'firstName', /nombre/i],
        ['el apellido', 'lastName', /apellido/i]
    ])('%s', (_label, field, mentionsField) => {
        it.each(INVALID_NAMES)(
            '%s responde 400 con un mensaje que lo menciona, sin crear al profesor ni mandar mail',
            async (_case, value) => {
                const { app, db } = await loadApp();

                const response = await signUp(app, { ...NEW_PROFESSOR, [field]: value });

                expectErrorResponse(response, 400);
                expect(response.body.message).toMatch(mentionsField);
                expect(findNewProfessor(db)).toBeUndefined();
                expect(mockSendEmail).not.toHaveBeenCalled();
            }
        );
    });

    it('guarda el nombre y el apellido recortados', async () => {
        const { app, db } = await loadApp();

        const response = await signUp(app, { ...NEW_PROFESSOR, firstName: '  Ana María ', lastName: '\tPérez\n' });

        expect(response.status).toBe(201);
        expect(findNewProfessor(db)).toMatchObject({ firstName: 'Ana María', lastName: 'Pérez' });
    });

    it('acepta exactamente 50 caracteres (sin contar los espacios de los bordes)', async () => {
        const { app, db } = await loadApp();
        const fiftyCharacters = 'a'.repeat(50);

        const response = await signUp(app, { ...NEW_PROFESSOR, firstName: ` ${fiftyCharacters} `, lastName: fiftyCharacters });

        expect(response.status).toBe(201);
        expect(findNewProfessor(db)).toMatchObject({ firstName: fiftyCharacters, lastName: fiftyCharacters });
    });
});
