import { prisma } from 'src/config/prisma';
import { Professor } from '@prisma/client';

export interface ResetPasswordHelperParams {
    email: string;
    hashedPassword: string;
}

export const ResetPasswordHelper = async (params: ResetPasswordHelperParams): Promise<Professor> => {
    const [professor] = await prisma.$transaction([
        prisma.professor.update({
            where: {
                email: params.email
            },
            data: {
                password: params.hashedPassword,
                passwordChangedAt: new Date(),
                resetPasswordCode: null,
                resetPasswordCodeCreatedAt: null,
                resetPasswordCodeFailedAttempts: 0,
                emailVerificationTokenHash: null,
                emailVerificationExpiresAt: null,
                emailVerificationSentAt: null
            }
        }),
        // Usar el código que llegó a la casilla prueba que el email es suyo; una cuenta ya verificada conserva su fecha
        prisma.professor.updateMany({
            where: { email: params.email, emailVerifiedAt: null },
            data: { emailVerifiedAt: new Date() }
        })
    ]);

    return professor;
};
