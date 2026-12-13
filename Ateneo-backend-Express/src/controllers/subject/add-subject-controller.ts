import { AddSubjectHelper, SubjectResponse } from 'src/helpers/subject/add-subject-helper';

export interface AddSubjectControllerParams {
    academicYear: number;
    name: string;
    institution: string;
    degree: string;
    professorId: string;
}

export const AddSubjectController = async (params: AddSubjectControllerParams): Promise<SubjectResponse> => {
    const { academicYear, name, institution, degree, professorId } = params;
    return await AddSubjectHelper({ academicYear, name, institution, degree, professorId });
};
