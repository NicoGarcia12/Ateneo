import express, { NextFunction, Request, Response } from 'express';
import { authenticate, requireRole } from 'src/middlewares/auth';
import { fakeDb } from '../support/fake-prisma';
import { adminProfessor, expectErrorResponse, professorA, seedDb, sendRequest, tokenFor } from '../support/fixtures';

interface HttpError {
    status?: number;
    message?: string;
}

// App mínima: no hay rutas de admin en producción, así que el middleware se prueba montado acá.
// El manejador de errores replica el de src/app.ts por si los middlewares delegan con next(err).
const buildAdminOnlyApp = (): express.Express => {
    const app = express();
    app.get('/solo-admin', authenticate, requireRole('ADMIN'), (_req: Request, res: Response) => {
        res.status(200).json({ ok: true });
    });
    app.use((err: HttpError, _req: Request, res: Response, _next: NextFunction) => {
        const status = err.status ?? 500;
        res.status(status).json({ status, message: err.message });
    });
    return app;
};

describe("requireRole('ADMIN')", () => {
    beforeEach(() => seedDb(fakeDb));

    it('responde 403 { status, message } a un PROFESSOR', async () => {
        const response = await sendRequest(buildAdminOnlyApp(), 'get', '/solo-admin', { token: tokenFor(professorA) });

        expectErrorResponse(response, 403);
    });

    it('deja pasar a un ADMIN', async () => {
        const response = await sendRequest(buildAdminOnlyApp(), 'get', '/solo-admin', { token: tokenFor(adminProfessor) });

        expect(response.status).toBe(200);
        expect(response.body).toEqual({ ok: true });
    });

    it('vale el rol de la base: un PROFESSOR con un token que dice ADMIN recibe 403', async () => {
        const response = await sendRequest(buildAdminOnlyApp(), 'get', '/solo-admin', {
            token: tokenFor({ ...professorA, role: 'ADMIN' })
        });

        expectErrorResponse(response, 403);
    });

    it('vale el rol de la base: un ADMIN con un token emitido cuando era PROFESSOR pasa', async () => {
        const response = await sendRequest(buildAdminOnlyApp(), 'get', '/solo-admin', {
            token: tokenFor({ ...adminProfessor, role: 'PROFESSOR' })
        });

        expect(response.status).toBe(200);
    });

    it('sin token responde 401 antes de evaluar el rol', async () => {
        const response = await sendRequest(buildAdminOnlyApp(), 'get', '/solo-admin');

        expectErrorResponse(response, 401);
    });
});
