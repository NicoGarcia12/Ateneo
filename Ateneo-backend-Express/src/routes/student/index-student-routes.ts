import { Router } from 'express';

import { GetStudentHandler } from 'src/handlers/student/get-student-handler';
import { AddStudentHandler } from 'src/handlers/student/add-student-handler';
import { GetStudentsBySubjectHandler } from 'src/handlers/student/get-students-by-subject-handler';
import { GetStudentByDniHandler } from 'src/handlers/student/get-student-by-dni-handler';
import { UpdateStudentHandler } from 'src/handlers/student/update-student-handler';
import { DeleteStudentHandler } from 'src/handlers/student/delete-student-handler';
import { requireStudentAccess, requireStudentDeletion, requireStudentUpdate, requireSubjectOwnership } from 'src/middlewares/ownership';
import { studentLookupLimiter } from 'src/middlewares/rate-limiters';

const studentRouter = Router();

studentRouter.get('/:studentId', requireStudentAccess(), GetStudentHandler);
studentRouter.post('/add', requireSubjectOwnership('subjectId', 'query'), AddStudentHandler);
studentRouter.put('/:studentId', requireStudentUpdate(), UpdateStudentHandler);
studentRouter.delete('/:studentId', requireStudentDeletion(), DeleteStudentHandler);
studentRouter.get('/by-subject/:subjectId', requireSubjectOwnership(), GetStudentsBySubjectHandler);
// Abierta a cualquier profesor autenticado: el front la usa para sumar a su materia un alumno que ya existe
studentRouter.get('/by-dni/:dni', studentLookupLimiter, GetStudentByDniHandler);

export default studentRouter;
