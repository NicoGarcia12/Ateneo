import { Router } from 'express';
import { GetSubjectHandler } from 'src/handlers/subject/get-subject-handler';
import { AddSubjectHandler } from 'src/handlers/subject/add-subject-handler';
import { AddStudentToSubjectHandler } from 'src/handlers/subject/add-student-to-subject-handler';
import { GenerateAcademicSummaryPDFHandler } from 'src/handlers/subject/generate-academic-summary-pdf-handler';
import { SendAcademicSummaryEmailHandler } from 'src/handlers/subject/send-academic-summary-email-handler';
import { RemoveStudentFromSubjectHandler } from 'src/handlers/subject/remove-student-from-subject-handler';
import { DeleteSubjectHandler } from 'src/handlers/subject/delete-subject-handler';
import { UpdateSubjectHandler } from 'src/handlers/subject/update-subject-handler';
import { requireSubjectOwnership } from 'src/middlewares/ownership';

const subjectRouter = Router();
subjectRouter.post('/add', AddSubjectHandler);
subjectRouter.get('/:subjectId', requireSubjectOwnership(), GetSubjectHandler);
subjectRouter.post('/:subjectId/add-student/:studentId', requireSubjectOwnership(), AddStudentToSubjectHandler);
subjectRouter.delete('/:subjectId/remove-student/:studentId', requireSubjectOwnership(), RemoveStudentFromSubjectHandler);
subjectRouter.post('/:subjectId/generate-academic-summary-pdf', requireSubjectOwnership(), GenerateAcademicSummaryPDFHandler);
subjectRouter.post('/:subjectId/send-academic-summary-email', requireSubjectOwnership(), SendAcademicSummaryEmailHandler);
subjectRouter.delete('/:subjectId', requireSubjectOwnership(), DeleteSubjectHandler);
subjectRouter.put('/:subjectId', requireSubjectOwnership(), UpdateSubjectHandler);

export default subjectRouter;
