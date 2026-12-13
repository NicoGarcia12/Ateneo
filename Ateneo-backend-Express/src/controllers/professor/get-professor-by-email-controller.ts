import { GetProfessorByEmailHelper } from 'src/helpers/professor/get-professor-by-email-helper';
import { NotFoundError } from 'src/utils/custom-errors';
import { normalizeEmail } from 'src/utils/normalize-email';

export interface GetProfessorByEmailControllerParams {
    email: string;
}

export const GetProfessorByEmailController = async (params: GetProfessorByEmailControllerParams) => {
    const professor = await GetProfessorByEmailHelper(normalizeEmail(params.email));

    if (!professor) {
        throw new NotFoundError('No existe un profesor con ese email');
    }

    return professor;
};
