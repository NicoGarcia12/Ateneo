import { prisma } from 'src/config/prisma';
import { MAX_RESET_CODE_ATTEMPTS } from 'src/utils/generate-reset-password-code';

// Cada helper se condiciona al código leído: si entretanto se pidió otro, no toca el contador del código nuevo

// Reserva el intento antes de comparar: con pedidos simultáneos, como mucho MAX_RESET_CODE_ATTEMPTS comparan contra un código
export const ReserveResetCodeAttemptHelper = async (email: string, resetPasswordCode: string): Promise<boolean> => {
    const { count } = await prisma.professor.updateMany({
        where: { email, resetPasswordCode, resetPasswordCodeFailedAttempts: { lt: MAX_RESET_CODE_ATTEMPTS } },
        data: { resetPasswordCodeFailedAttempts: { increment: 1 } }
    });
    return count > 0;
};

// Devuelve el intento que reservó un código correcto, para que verificarlo no consuma cupo
export const ReleaseResetCodeAttemptHelper = async (email: string, resetPasswordCode: string): Promise<void> => {
    await prisma.professor.updateMany({
        where: { email, resetPasswordCode, resetPasswordCodeFailedAttempts: { gt: 0 } },
        data: { resetPasswordCodeFailedAttempts: { decrement: 1 } }
    });
};

// Al llegar al tope borra el código y el contador; la fecha queda para que siga rigiendo la espera entre pedidos
export const InvalidateExhaustedResetCodeHelper = async (email: string, resetPasswordCode: string): Promise<void> => {
    await prisma.professor.updateMany({
        where: { email, resetPasswordCode, resetPasswordCodeFailedAttempts: { gte: MAX_RESET_CODE_ATTEMPTS } },
        data: { resetPasswordCode: null, resetPasswordCodeFailedAttempts: 0 }
    });
};
