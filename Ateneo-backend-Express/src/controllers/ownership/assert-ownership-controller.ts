import {
    GetClassOwnerIdHelper,
    GetGradeOwnerIdHelper,
    GetStudentOwnerIdsHelper,
    GetSubjectOwnerIdHelper
} from 'src/helpers/ownership/get-resource-owner-helper';
import { AuthenticatedProfessor } from 'src/types/authenticated-professor';
import { ForbiddenError, NotFoundError } from 'src/utils/custom-errors';
import { normalizeEmail } from 'src/utils/normalize-email';

export type OwnershipAssertion = (resourceId: string, professor: AuthenticatedProfessor) => Promise<void>;

const STUDENT_NOT_FOUND_MESSAGE = 'No existe un estudiante con ese id';
const STUDENT_FORBIDDEN_MESSAGE = 'No tienes acceso a este alumno';
const OTHER_PROFESSOR_MESSAGE = 'No tienes acceso a los datos de otro profesor';

const assertOwner = (
    ownerId: string | null,
    professor: AuthenticatedProfessor,
    notFoundMessage: string,
    forbiddenMessage: string
): void => {
    if (ownerId === null) {
        throw new NotFoundError(notFoundMessage);
    }
    if (ownerId !== professor.id) {
        throw new ForbiddenError(forbiddenMessage);
    }
};

const getStudentOwnerIdsHeldBy = async (studentId: string, professor: AuthenticatedProfessor): Promise<string[]> => {
    const ownerIds = await GetStudentOwnerIdsHelper(studentId);
    if (ownerIds === null) {
        throw new NotFoundError(STUDENT_NOT_FOUND_MESSAGE);
    }
    if (!ownerIds.includes(professor.id)) {
        throw new ForbiddenError(STUDENT_FORBIDDEN_MESSAGE);
    }
    return ownerIds;
};

export const AssertSubjectOwnershipController: OwnershipAssertion = async (subjectId, professor) => {
    assertOwner(await GetSubjectOwnerIdHelper(subjectId), professor, 'No existe una materia con ese id', 'No tienes acceso a esta materia');
};

export const AssertClassOwnershipController: OwnershipAssertion = async (classId, professor) => {
    assertOwner(await GetClassOwnerIdHelper(classId), professor, 'Clase no encontrada', 'No tienes acceso a esta clase');
};

export const AssertGradeOwnershipController: OwnershipAssertion = async (gradeId, professor) => {
    assertOwner(await GetGradeOwnerIdHelper(gradeId), professor, 'La nota no existe', 'No tienes acceso a esta nota');
};

export const AssertStudentAccessController: OwnershipAssertion = async (studentId, professor) => {
    await getStudentOwnerIdsHeldBy(studentId, professor);
};

const assertStudentExclusive =
    (sharedStudentMessage: string): OwnershipAssertion =>
    async (studentId, professor) => {
        const ownerIds = await getStudentOwnerIdsHeldBy(studentId, professor);
        if (ownerIds.some((ownerId) => ownerId !== professor.id)) {
            throw new ForbiddenError(sharedStudentMessage);
        }
    };

export const AssertStudentUpdateController = assertStudentExclusive(
    'No puedes modificar a este alumno porque también está en materias de otros profesores. Pídele el cambio a un administrador'
);

export const AssertStudentDeletionController = assertStudentExclusive(
    'No puedes eliminar a este alumno porque también está en materias de otros profesores. Desvincúlalo de tu materia en lugar de eliminarlo'
);

export const AssertOwnProfessorController: OwnershipAssertion = async (professorId, professor) => {
    if (professorId !== professor.id) {
        throw new ForbiddenError(OTHER_PROFESSOR_MESSAGE);
    }
};

export const AssertOwnProfessorEmailController: OwnershipAssertion = async (email, professor) => {
    if (normalizeEmail(email) !== professor.email) {
        throw new ForbiddenError(OTHER_PROFESSOR_MESSAGE);
    }
};
