import type { Express } from 'express';
import type { Test } from 'supertest';
import { insertUnverifiedProfessor, unverifiedProfessor } from '../support/email-verification';
import { LOGIN_FAILED_MESSAGE, loadApp, sendRequest } from '../support/fixtures';

const login = (app: Express, password: string): Test =>
    sendRequest(app, 'post', '/professors/login', { body: { email: unverifiedProfessor.email, password } });

describe('POST /professors/login de un profesor sin verificar el mail', () => {
    it('con la contraseña correcta responde 403 EMAIL_NOT_VERIFIED con un mensaje y sin token', async () => {
        const { app, db } = await loadApp();
        insertUnverifiedProfessor(db);

        const response = await login(app, unverifiedProfessor.password);

        expect(response.status).toBe(403);
        expect(response.body).toMatchObject({ code: 'EMAIL_NOT_VERIFIED', message: expect.any(String) });
        expect(String(response.body.message).trim()).not.toBe('');
        expect(response.body).not.toHaveProperty('data');
    });

    // El 403 solo sale con la contraseña correcta: no consume el cupo de fallidos (5 por IP + mail) de los limitadores de login
    it('con la contraseña correcta sigue respondiendo 403 y no 429 aunque lo intente más veces que el cupo de fallidos', async () => {
        const { app, db } = await loadApp();
        insertUnverifiedProfessor(db);

        const statuses: number[] = [];
        for (let attempt = 0; attempt < 6; attempt++) {
            statuses.push((await login(app, unverifiedProfessor.password)).status);
        }

        expect(statuses).toEqual([403, 403, 403, 403, 403, 403]);
    });

    // Sin la contraseña no se revela si el mail existe ni si falta verificarlo
    it('con la contraseña incorrecta responde el mismo 401 de credenciales inválidas, sin el código de verificación pendiente', async () => {
        const { app, db } = await loadApp();
        insertUnverifiedProfessor(db);

        const response = await login(app, 'clave-incorrecta');

        expect(response.status).toBe(401);
        expect(response.body).toEqual({ status: 401, message: LOGIN_FAILED_MESSAGE });
    });
});
