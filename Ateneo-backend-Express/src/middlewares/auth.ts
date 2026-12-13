import { RequestHandler } from 'express';
import { Role } from '@prisma/client';
import { AuthenticateProfessorController } from 'src/controllers/professor/authenticate-professor-controller';
import { guard } from 'src/middlewares/guard';
import { ForbiddenError } from 'src/utils/custom-errors';
import { getRequestProfessor } from 'src/utils/get-request-professor';

export const authenticate: RequestHandler = guard(async (req) => {
    req.professor = await AuthenticateProfessorController(req.headers.authorization);
});

export const requireRole = (...roles: Role[]): RequestHandler =>
    guard((req) => {
        if (!roles.includes(getRequestProfessor(req).role)) {
            throw new ForbiddenError('No tienes permisos para realizar esta acción');
        }
    });
