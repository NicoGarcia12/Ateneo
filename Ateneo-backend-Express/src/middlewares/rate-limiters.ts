import { rateLimit, RateLimitRequestHandler } from 'express-rate-limit';
import { RESET_CODE_VALIDITY_MINUTES } from 'src/utils/generate-reset-password-code';

const MS_PER_MINUTE = 60 * 1000;
const TOO_MANY_REQUESTS_STATUS = 429;

const PASSWORD_MAX_FAILED_ATTEMPTS = 5;
const PASSWORD_ATTEMPT_WINDOW_MINUTES = 15;

const RESET_CODE_MAX_FAILED_ATTEMPTS = 5;
// Con ventana >= validez hay como mucho RESET_CODE_MAX_FAILED_ATTEMPTS fallidos por IP durante la vida de un código
const RESET_CODE_WINDOW_MINUTES = RESET_CODE_VALIDITY_MINUTES;

const PASSWORD_RESET_REQUEST_MAX_REQUESTS = 5;
const PASSWORD_RESET_REQUEST_WINDOW_MINUTES = 60;

const STUDENT_LOOKUP_MAX_REQUESTS = 30;
const STUDENT_LOOKUP_WINDOW_MINUTES = 15;

interface LimiterParams {
    limit: number;
    windowMinutes: number;
    skipSuccessfulRequests: boolean;
    message: string;
}

const createLimiter = (params: LimiterParams): RateLimitRequestHandler => {
    const { limit, windowMinutes, skipSuccessfulRequests, message } = params;

    return rateLimit({
        windowMs: windowMinutes * MS_PER_MINUTE,
        limit,
        skipSuccessfulRequests,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        statusCode: TOO_MANY_REQUESTS_STATUS,
        message: { status: TOO_MANY_REQUESTS_STATUS, message }
    });
};

// Una sola instancia para todas las rutas que comparan la contraseña (login y edición de perfil): comparten el cupo
export const passwordAttemptLimiter = createLimiter({
    limit: PASSWORD_MAX_FAILED_ATTEMPTS,
    windowMinutes: PASSWORD_ATTEMPT_WINDOW_MINUTES,
    skipSuccessfulRequests: true,
    message: `Demasiados intentos fallidos. Por favor, inténtalo de nuevo en ${PASSWORD_ATTEMPT_WINDOW_MINUTES} minutos`
});

// Una sola instancia para verify-reset-code y reset-password: ambos comparan el código y deben compartir el cupo
export const resetCodeLimiter = createLimiter({
    limit: RESET_CODE_MAX_FAILED_ATTEMPTS,
    windowMinutes: RESET_CODE_WINDOW_MINUTES,
    skipSuccessfulRequests: true,
    message: `Demasiados intentos fallidos de verificación del código. Por favor, inténtalo de nuevo en ${RESET_CODE_WINDOW_MINUTES} minutos`
});

export const passwordResetRequestLimiter = createLimiter({
    limit: PASSWORD_RESET_REQUEST_MAX_REQUESTS,
    windowMinutes: PASSWORD_RESET_REQUEST_WINDOW_MINUTES,
    skipSuccessfulRequests: false,
    message: `Demasiadas solicitudes de reseteo de contraseña. Por favor, inténtalo de nuevo en ${PASSWORD_RESET_REQUEST_WINDOW_MINUTES} minutos`
});

// Frena la enumeración de alumnos por DNI: cuenta todas las búsquedas, encuentren o no
export const studentLookupLimiter = createLimiter({
    limit: STUDENT_LOOKUP_MAX_REQUESTS,
    windowMinutes: STUDENT_LOOKUP_WINDOW_MINUTES,
    skipSuccessfulRequests: false,
    message: `Demasiadas búsquedas de alumnos por DNI. Por favor, inténtalo de nuevo en ${STUDENT_LOOKUP_WINDOW_MINUTES} minutos`
});
