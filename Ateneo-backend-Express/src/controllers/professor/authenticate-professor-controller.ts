import * as jwt from 'jsonwebtoken';
import { GetAuthenticatedProfessorHelper } from 'src/helpers/professor/get-authenticated-professor-helper';
import { AuthenticatedProfessor } from 'src/types/authenticated-professor';
import { InternalError, UnauthorizedError } from 'src/utils/custom-errors';
import { AUTH_REQUIRED_MESSAGE } from 'src/utils/get-request-professor';

const INVALID_SESSION_MESSAGE = 'La sesión no es válida o expiró. Por favor, inicia sesión nuevamente';

const BEARER_PATTERN = /^Bearer (\S+)$/i;

interface TokenClaims {
    professorId: string;
    issuedAt: number | undefined;
}

const readTokenClaims = (token: string, secretKey: string): TokenClaims => {
    let payload: string | jwt.JwtPayload;
    try {
        payload = jwt.verify(token, secretKey, { algorithms: ['HS256'] });
    } catch (error) {
        if (error instanceof jwt.JsonWebTokenError) {
            throw new UnauthorizedError(INVALID_SESSION_MESSAGE);
        }
        throw error;
    }

    if (typeof payload !== 'object' || typeof payload['id'] !== 'string') {
        throw new UnauthorizedError(INVALID_SESSION_MESSAGE);
    }
    return { professorId: payload['id'], issuedAt: payload.iat };
};

// iat tiene precisión de segundos: el cambio se trunca al segundo para que un token emitido en ese mismo segundo siga valiendo
const isIssuedBeforePasswordChange = (issuedAt: number | undefined, passwordChangedAt: Date | null): boolean => {
    if (passwordChangedAt === null) {
        return false;
    }
    return issuedAt === undefined || issuedAt < Math.floor(passwordChangedAt.getTime() / 1000);
};

export const AuthenticateProfessorController = async (authorization: string | undefined): Promise<AuthenticatedProfessor> => {
    const token = authorization?.match(BEARER_PATTERN)?.[1];
    if (!token) {
        throw new UnauthorizedError(AUTH_REQUIRED_MESSAGE);
    }

    const secretKey = process.env['JWT_SECRET_KEY'];
    if (!secretKey) {
        throw new InternalError('La clave secreta para JWT no está definida');
    }

    const { professorId, issuedAt } = readTokenClaims(token, secretKey);
    const professor = await GetAuthenticatedProfessorHelper(professorId);
    if (!professor || isIssuedBeforePasswordChange(issuedAt, professor.passwordChangedAt)) {
        throw new UnauthorizedError(INVALID_SESSION_MESSAGE);
    }
    return { id: professor.id, email: professor.email, role: professor.role };
};
