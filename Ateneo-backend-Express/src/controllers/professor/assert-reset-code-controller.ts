import { GetProfessorResetCodeByEmailHelper } from 'src/helpers/professor/get-professor-reset-code-by-email-helper';
import { InvalidateExhaustedResetCodeHelper, ReserveResetCodeAttemptHelper } from 'src/helpers/professor/reset-code-attempt-helper';
import { isResetCodeValid } from 'src/utils/generate-reset-password-code';
import { NotFoundError, UnauthorizedError } from 'src/utils/custom-errors';

const INCORRECT_CODE_MESSAGE = 'El código de verificación es incorrecto';

// Compartido por verify-reset-code y reset-password: ambos suman al mismo contador de fallidos del código.
// Recibe el email ya normalizado; si el código es correcto, el intento queda reservado
export const AssertResetCodeController = async (email: string, code: unknown): Promise<void> => {
    const professor = await GetProfessorResetCodeByEmailHelper(email);

    if (!professor) {
        throw new NotFoundError('No se encontró un profesor con ese email');
    }

    const { resetPasswordCode, resetPasswordCodeCreatedAt } = professor;

    // Sin código vigente (nunca pedido, usado o invalidado por fallidos) se responde como un código incorrecto
    if (!resetPasswordCode || !resetPasswordCodeCreatedAt) {
        throw new UnauthorizedError(INCORRECT_CODE_MESSAGE);
    }

    if (!isResetCodeValid(resetPasswordCodeCreatedAt)) {
        throw new UnauthorizedError('El código de verificación ha expirado. Por favor, solicita uno nuevo');
    }

    if (!(await ReserveResetCodeAttemptHelper(email, resetPasswordCode))) {
        throw new UnauthorizedError(INCORRECT_CODE_MESSAGE);
    }

    if (resetPasswordCode !== code) {
        await InvalidateExhaustedResetCodeHelper(email, resetPasswordCode);
        throw new UnauthorizedError(INCORRECT_CODE_MESSAGE);
    }
};
