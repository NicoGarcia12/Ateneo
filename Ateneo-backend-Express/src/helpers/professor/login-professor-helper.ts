import { Role } from '@prisma/client';
import { prisma } from 'src/config/prisma';

export type PartialProfessor = {
    id: string;
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    emailActivated: boolean;
    emailVerifiedAt: Date | null;
    role: Role;
} | null;

export const LoginProfessorHelper = async (email: string): Promise<PartialProfessor> => {
    try {
        const professor = await prisma.professor.findUnique({
            where: { email },
            select: {
                id: true,
                email: true,
                password: true,
                firstName: true,
                lastName: true,
                emailActivated: true,
                emailVerifiedAt: true,
                role: true
            }
        });

        return professor;
    } catch (error: any) {
        throw error;
    }
};
