import { Professor } from '@prisma/client';
import { LoginProfessorHelper, PartialProfessor } from 'src/helpers/professor/login-professor-helper';
import bcrypt from 'bcrypt';
import { UnauthorizedError, InternalError, ForbiddenError } from 'src/utils/custom-errors';
import { normalizeEmail } from 'src/utils/normalize-email';

export interface LoginProfessorControllerParams {
    email: string;
    password: string;
}

export const LoginProfessorController = async (params: LoginProfessorControllerParams): Promise<PartialProfessor> => {
    const { email, password } = params;
    const professor: PartialProfessor | null = await LoginProfessorHelper(normalizeEmail(email));

    const passwordMatch = professor ? await bcrypt.compare(password, professor.password) : false;

    if (!professor || !passwordMatch) {
        throw new UnauthorizedError('No se pudo iniciar sesión. Por favor, verifica tus credenciales e inténtalo de nuevo');
    }

    // Va después de comparar la contraseña: sin ella no se revela que el email existe ni que falta verificarlo
    if (!professor.emailVerifiedAt) {
        throw new ForbiddenError(
            'Debes verificar tu email antes de iniciar sesión. Revisa tu casilla o solicita un nuevo email de verificación',
            'EMAIL_NOT_VERIFIED'
        );
    }

    return professor;
};
