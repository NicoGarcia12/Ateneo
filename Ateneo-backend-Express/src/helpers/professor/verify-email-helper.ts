import { prisma } from 'src/config/prisma';

export interface VerifyEmailHelperParams {
    tokenHash: string;
    verifiedAt: Date;
}

// Busca y consume el token en una sola escritura: dos pedidos simultáneos con el mismo token no pueden usarlo dos veces
export const VerifyEmailHelper = async (params: VerifyEmailHelperParams): Promise<boolean> => {
    const { count } = await prisma.professor.updateMany({
        where: {
            emailVerificationTokenHash: params.tokenHash,
            emailVerificationExpiresAt: { gt: params.verifiedAt }
        },
        data: {
            emailVerifiedAt: params.verifiedAt,
            emailVerificationTokenHash: null,
            emailVerificationExpiresAt: null,
            emailVerificationSentAt: null
        }
    });

    return count > 0;
};
