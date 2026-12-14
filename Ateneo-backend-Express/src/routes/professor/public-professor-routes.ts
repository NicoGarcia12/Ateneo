import { Router } from 'express';
import { SignUpProfessorHandler } from 'src/handlers/professor/sign-up-professor-handler';
import { LoginProfessorHandler } from 'src/handlers/professor/login-professor-handler';
import { RequestPasswordResetHandler } from 'src/handlers/professor/request-password-reset-handler';
import { VerifyResetCodeHandler } from 'src/handlers/professor/verify-reset-code-handler';
import { ResetPasswordHandler } from 'src/handlers/professor/reset-password-handler';
import { VerifyEmailHandler } from 'src/handlers/professor/verify-email-handler';
import { ResendVerificationHandler } from 'src/handlers/professor/resend-verification-handler';
import {
    emailVerificationResendLimiter,
    loginAttemptLimiter,
    loginIpLimiter,
    passwordResetRequestLimiter,
    resetCodeLimiter,
    signUpLimiter,
    verifyEmailLimiter
} from 'src/middlewares/rate-limiters';

// Únicas rutas sin token: index-routes monta authenticate después de este router
const publicProfessorRouter = Router();

// El tope por IP va primero: los rechazos del cupo por mail (429) también le suman
publicProfessorRouter.post('/login', loginIpLimiter, loginAttemptLimiter, LoginProfessorHandler);
publicProfessorRouter.post('/sign-up', signUpLimiter, SignUpProfessorHandler);
publicProfessorRouter.post('/request-password-reset', passwordResetRequestLimiter, RequestPasswordResetHandler);
publicProfessorRouter.post('/verify-reset-code', resetCodeLimiter, VerifyResetCodeHandler);
publicProfessorRouter.post('/reset-password', resetCodeLimiter, ResetPasswordHandler);
publicProfessorRouter.post('/verify-email', verifyEmailLimiter, VerifyEmailHandler);
publicProfessorRouter.post('/resend-verification', emailVerificationResendLimiter, ResendVerificationHandler);

export default publicProfessorRouter;
