import { prisma } from 'src/config/prisma';
import { generateId } from 'src/utils/generate-id';

export interface SignUpProfessorHelperParams {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    emailVerificationTokenHash: string;
    emailVerificationExpiresAt: Date;
    emailVerificationSentAt: Date;
}

// emailVerifiedAt queda null hasta que el profesor abra el link del mail
export const SignUpProfessorHelper = async (params: SignUpProfessorHelperParams): Promise<void> => {
    await prisma.professor.create({
        data: {
            id: generateId('professor'),
            ...params,
            emailActivated: true
        },
        select: { id: true }
    });
};
