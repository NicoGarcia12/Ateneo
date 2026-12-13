import { Request } from 'express';
import { AuthenticatedProfessor } from 'src/types/authenticated-professor';
import { UnauthorizedError } from 'src/utils/custom-errors';

export const AUTH_REQUIRED_MESSAGE = 'Debes iniciar sesión para acceder a este recurso';

export const getRequestProfessor = (req: Request): AuthenticatedProfessor => {
    if (!req.professor) {
        throw new UnauthorizedError(AUTH_REQUIRED_MESSAGE);
    }
    return req.professor;
};
