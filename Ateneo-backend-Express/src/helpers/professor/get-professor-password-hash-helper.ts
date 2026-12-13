import { prisma } from 'src/config/prisma';

export const GetProfessorPasswordHashHelper = async (professorId: string): Promise<string | null> => {
    const professor = await prisma.professor.findUnique({
        where: { id: professorId },
        select: { password: true }
    });
    return professor?.password ?? null;
};
