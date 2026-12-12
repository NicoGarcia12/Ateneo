import { Router } from 'express';
import { SignUpProfessorHandler } from 'src/handlers/professor/sign-up-professor-handler';
import { LoginProfessorHandler } from 'src/handlers/professor/login-professor-handler';
import { GetProfessorHandler } from 'src/handlers/professor/get-professor-handler';
import { GetProfessorByEmailHandler } from 'src/handlers/professor/get-professor-by-email-handler';
import { GetAllSubjectsByIdProfessorHandler } from 'src/handlers/subject/get-all-subjects-handler';
import { UpdateProfessorHandler } from 'src/handlers/professor/update-professor-handler';
import { RequestPasswordResetHandler } from 'src/handlers/professor/request-password-reset-handler';
import { VerifyResetCodeHandler } from 'src/handlers/professor/verify-reset-code-handler';
import { ResetPasswordHandler } from 'src/handlers/professor/reset-password-handler';
import { passwordAttemptLimiter, passwordResetRequestLimiter, resetCodeLimiter } from 'src/middlewares/rate-limiters';

const professorRouter = Router();

professorRouter.post('/login', passwordAttemptLimiter, LoginProfessorHandler);
professorRouter.post('/sign-up', SignUpProfessorHandler);
professorRouter.post('/request-password-reset', passwordResetRequestLimiter, RequestPasswordResetHandler);
professorRouter.post('/verify-reset-code', resetCodeLimiter, VerifyResetCodeHandler);
professorRouter.post('/reset-password', resetCodeLimiter, ResetPasswordHandler);
professorRouter.get('/:professorId', GetProfessorHandler);
professorRouter.get('/by-email/:email', GetProfessorByEmailHandler);
professorRouter.get('/:professorId/subjects', GetAllSubjectsByIdProfessorHandler);
professorRouter.put('/:professorId', passwordAttemptLimiter, UpdateProfessorHandler);

export default professorRouter;
