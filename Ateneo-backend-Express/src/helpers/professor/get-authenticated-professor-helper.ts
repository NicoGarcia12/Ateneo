import { prisma } from 'src/config/prisma';
import { AuthenticatedProfessor } from 'src/types/authenticated-professor';

export interface ProfessorAuthenticationRecord extends AuthenticatedProfessor {
    readonly passwordChangedAt: Date | null;
}

export const GetAuthenticatedProfessorHelper = async (professorId: string): Promise<ProfessorAuthenticationRecord | null> => {
    return await prisma.professor.findUnique({
        where: { id: professorId },
        select: { id: true, email: true, role: true, passwordChangedAt: true }
    });
};
