import { prisma } from 'src/config/prisma';

export interface ProfessorResetCode {
    resetPasswordCode: string | null;
    resetPasswordCodeCreatedAt: Date | null;
}

export const GetProfessorResetCodeByEmailHelper = async (email: string): Promise<ProfessorResetCode | null> => {
    return await prisma.professor.findUnique({
        where: { email },
        select: {
            resetPasswordCode: true,
            resetPasswordCodeCreatedAt: true
        }
    });
};
