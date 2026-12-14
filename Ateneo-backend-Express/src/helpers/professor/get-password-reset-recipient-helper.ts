import { prisma } from 'src/config/prisma';

export interface PasswordResetRecipient {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    resetPasswordCodeCreatedAt: Date | null;
}

export const GetPasswordResetRecipientHelper = async (email: string): Promise<PasswordResetRecipient | null> => {
    return await prisma.professor.findUnique({
        where: { email },
        select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            resetPasswordCodeCreatedAt: true
        }
    });
};
