import { Request, RequestHandler } from 'express';
import {
    AssertClassOwnershipController,
    AssertGradeOwnershipController,
    AssertOwnProfessorController,
    AssertOwnProfessorEmailController,
    AssertStudentAccessController,
    AssertStudentDeletionController,
    AssertStudentUpdateController,
    AssertSubjectOwnershipController,
    OwnershipAssertion
} from 'src/controllers/ownership/assert-ownership-controller';
import { guard } from 'src/middlewares/guard';
import { ValidationError } from 'src/utils/custom-errors';
import { getRequestProfessor } from 'src/utils/get-request-professor';

type IdLocation = 'params' | 'body' | 'query';

// Sin id en body o query no hay recurso que proteger: el handler valida si era obligatorio
const readResourceId = (req: Request, key: string, location: IdLocation): string | undefined => {
    const value: unknown = req[location]?.[key];
    if (value === undefined || value === '') {
        return undefined;
    }
    if (typeof value !== 'string') {
        throw new ValidationError('El identificador enviado no es válido');
    }
    return value;
};

const guardResource = (assertion: OwnershipAssertion, key: string, location: IdLocation): RequestHandler =>
    guard(async (req) => {
        const resourceId = readResourceId(req, key, location);
        if (resourceId !== undefined) {
            await assertion(resourceId, getRequestProfessor(req));
        }
    });

export const requireSubjectOwnership = (key = 'subjectId', location: IdLocation = 'params'): RequestHandler =>
    guardResource(AssertSubjectOwnershipController, key, location);

export const requireClassOwnership = (key = 'classId'): RequestHandler => guardResource(AssertClassOwnershipController, key, 'params');

export const requireGradeOwnership = (key: string): RequestHandler => guardResource(AssertGradeOwnershipController, key, 'params');

export const requireStudentAccess = (key = 'studentId'): RequestHandler => guardResource(AssertStudentAccessController, key, 'params');

export const requireStudentUpdate = (key = 'studentId'): RequestHandler => guardResource(AssertStudentUpdateController, key, 'params');

export const requireStudentDeletion = (key = 'studentId'): RequestHandler => guardResource(AssertStudentDeletionController, key, 'params');

export const requireOwnProfessor = (key = 'professorId'): RequestHandler => guardResource(AssertOwnProfessorController, key, 'params');

// Se compara antes de buscar para no revelar qué emails están registrados
export const requireOwnProfessorEmail = (key = 'email'): RequestHandler => guardResource(AssertOwnProfessorEmailController, key, 'params');
