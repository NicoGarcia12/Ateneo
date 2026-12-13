import { Role } from '@prisma/client';

export interface AuthenticatedProfessor {
    readonly id: string;
    readonly email: string;
    readonly role: Role;
}

declare global {
    namespace Express {
        interface Request {
            professor?: AuthenticatedProfessor;
        }
    }
}
