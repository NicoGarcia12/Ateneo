import { Router } from 'express';
import { AddGradeHandler } from 'src/handlers/grade/add-grade-handler';
import { UpdateGradeHandler } from 'src/handlers/grade/update-grade-handler';
import { DeleteGradeHandler } from 'src/handlers/grade/delete-grade-handler';
import { GetGradesBySubjectHandler } from 'src/handlers/grade/get-grades-by-subject-handler';
import { AddStudentGradeHandler } from 'src/handlers/grade/add-student-grade-handler';
import { GetGradeHandler } from 'src/handlers/grade/get-grade-handler';
import { requireGradeOwnership, requireSubjectOwnership } from 'src/middlewares/ownership';

const gradeRouter = Router();

gradeRouter.post('/:gradeId/student/:studentId', requireGradeOwnership('gradeId'), AddStudentGradeHandler);
gradeRouter.post('/add', requireSubjectOwnership('subjectId', 'body'), AddGradeHandler);
gradeRouter.put('/:id', requireGradeOwnership('id'), UpdateGradeHandler);
gradeRouter.get('/by-subject/:subjectId', requireSubjectOwnership(), GetGradesBySubjectHandler);
gradeRouter.get('/:id', requireGradeOwnership('id'), GetGradeHandler);
gradeRouter.delete('/:id', requireGradeOwnership('id'), DeleteGradeHandler);

export default gradeRouter;
