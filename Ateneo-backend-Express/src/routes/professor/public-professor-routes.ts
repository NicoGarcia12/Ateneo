import { Router } from 'express';
import { SignUpProfessorHandler } from 'src/handlers/professor/sign-up-professor-handler';
import { LoginProfessorHandler } from 'src/handlers/professor/login-professor-handler';
import { RequestPasswordResetHandler } from 'src/handlers/professor/request-password-reset-handler';
import { VerifyResetCodeHandler } from 'src/handlers/professor/verify-reset-code-handler';
import { ResetPasswordHandler } from 'src/handlers/professor/reset-password-handler';
import { loginAttemptLimiter, loginIpLimiter, passwordResetRequestLimiter, resetCodeLimiter } from 'src/middlewares/rate-limiters';

// Únicas rutas sin token: index-routes monta authenticate después de este router
const publicProfessorRouter = Router();

// El tope por IP va primero: los rechazos del cupo por mail (429) también le suman
publicProfessorRouter.post('/login', loginIpLimiter, loginAttemptLimiter, LoginProfessorHandler);
publicProfessorRouter.post('/sign-up', SignUpProfessorHandler);
publicProfessorRouter.post('/request-password-reset', passwordResetRequestLimiter, RequestPasswordResetHandler);
publicProfessorRouter.post('/verify-reset-code', resetCodeLimiter, VerifyResetCodeHandler);
publicProfessorRouter.post('/reset-password', resetCodeLimiter, ResetPasswordHandler);

export default publicProfessorRouter;
