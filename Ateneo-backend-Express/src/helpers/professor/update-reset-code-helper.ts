import { prisma } from 'src/config/prisma';
import { RESET_REQUEST_COOLDOWN_MS } from 'src/utils/generate-reset-password-code';

export interface UpdateResetCodeParams {
    professorId: string;
    resetPasswordCode: string;
    resetPasswordCodeCreatedAt: Date;
}

// Guarda el código solo si no hay uno o el anterior tiene RESET_REQUEST_COOLDOWN_MS o más: de dos pedidos simultáneos escribe
// uno solo. Devuelve si lo guardó
export const UpdateResetCodeHelper = async (params: UpdateResetCodeParams): Promise<boolean> => {
    const cooldownStart = new Date(params.resetPasswordCodeCreatedAt.getTime() - RESET_REQUEST_COOLDOWN_MS);
    const { count } = await prisma.professor.updateMany({
        where: {
            id: params.professorId,
            OR: [{ resetPasswordCodeCreatedAt: null }, { resetPasswordCodeCreatedAt: { lte: cooldownStart } }]
        },
        data: {
            resetPasswordCode: params.resetPasswordCode,
            resetPasswordCodeCreatedAt: params.resetPasswordCodeCreatedAt,
            resetPasswordCodeFailedAttempts: 0
        }
    });
    return count > 0;
};

// Descarta el código cuyo mail no salió, para que un reintento inmediato no quede frenado por la espera.
// Condicionado a su fecha: no borra uno que haya guardado otro pedido
export const DiscardResetCodeHelper = async (professorId: string, resetPasswordCodeCreatedAt: Date): Promise<void> => {
    await prisma.professor.updateMany({
        where: { id: professorId, resetPasswordCodeCreatedAt },
        data: { resetPasswordCode: null, resetPasswordCodeCreatedAt: null }
    });
};
