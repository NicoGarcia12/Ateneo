import { Router } from 'express';
import { GetProfessorHandler } from 'src/handlers/professor/get-professor-handler';
import { GetProfessorByEmailHandler } from 'src/handlers/professor/get-professor-by-email-handler';
import { GetAllSubjectsByIdProfessorHandler } from 'src/handlers/subject/get-all-subjects-handler';
import { UpdateProfessorHandler } from 'src/handlers/professor/update-professor-handler';
import { profileUpdateAttemptLimiter } from 'src/middlewares/rate-limiters';
import { requireOwnProfessor, requireOwnProfessorEmail } from 'src/middlewares/ownership';

const professorRouter = Router();

professorRouter.get('/:professorId', requireOwnProfessor(), GetProfessorHandler);
professorRouter.get('/by-email/:email', requireOwnProfessorEmail(), GetProfessorByEmailHandler);
professorRouter.get('/:professorId/subjects', requireOwnProfessor(), GetAllSubjectsByIdProfessorHandler);
// El control de pertenencia va antes del limitador: un 401/403 no consume intentos de contraseña
professorRouter.put('/:professorId', requireOwnProfessor(), profileUpdateAttemptLimiter, UpdateProfessorHandler);

export default professorRouter;
