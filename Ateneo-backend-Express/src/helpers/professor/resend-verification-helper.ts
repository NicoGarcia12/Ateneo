import { prisma } from 'src/config/prisma';

export interface ResendVerificationHelperParams {
    professorId: string;
    tokenHash: string;
    expiresAt: Date;
    sentAt: Date;
    // Solo se renueva si el último envío es de este instante o anterior
    lastSentAtOrBefore: Date;
}

// La condición del cooldown va en el mismo update: dos reenvíos simultáneos no generan dos mails
export const ResendVerificationHelper = async (params: ResendVerificationHelperParams): Promise<boolean> => {
    const { count } = await prisma.professor.updateMany({
        where: {
            id: params.professorId,
            emailVerifiedAt: null,
            OR: [{ emailVerificationSentAt: null }, { emailVerificationSentAt: { lte: params.lastSentAtOrBefore } }]
        },
        data: {
            emailVerificationTokenHash: params.tokenHash,
            emailVerificationExpiresAt: params.expiresAt,
            emailVerificationSentAt: params.sentAt
        }
    });

    return count > 0;
};
