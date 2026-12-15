import type { Request, Response } from 'express';
import { ipKeyGenerator, rateLimit, RateLimitRequestHandler } from 'express-rate-limit';
import { RESET_CODE_VALIDITY_MINUTES } from 'src/utils/generate-reset-password-code';
import { normalizeEmailKey } from 'src/utils/normalize-email';

const MS_PER_MINUTE = 60 * 1000;
const TOO_MANY_REQUESTS_STATUS = 429;

const PASSWORD_MAX_FAILED_ATTEMPTS = 5;
const PASSWORD_ATTEMPT_WINDOW_MINUTES = 15;

// Tope por IP sumando todos los mails: frena a quien prueba una contraseña contra muchas cuentas desde la misma red
export const LOGIN_IP_MAX_FAILURES = 30;

const RESET_CODE_MAX_FAILED_ATTEMPTS = 5;
// Con ventana >= validez hay como mucho RESET_CODE_MAX_FAILED_ATTEMPTS fallidos por IP durante la vida de un código
const RESET_CODE_WINDOW_MINUTES = RESET_CODE_VALIDITY_MINUTES;

const PASSWORD_RESET_REQUEST_MAX_REQUESTS = 5;
const PASSWORD_RESET_REQUEST_WINDOW_MINUTES = 60;

const EMAIL_VERIFICATION_RESEND_MAX_REQUESTS = 5;
const EMAIL_VERIFICATION_RESEND_WINDOW_MINUTES = 60;

const EMAIL_VERIFICATION_MAX_FAILED_ATTEMPTS = 20;
const EMAIL_VERIFICATION_WINDOW_MINUTES = 15;

const SIGN_UP_MAX_REQUESTS = 5;
const SIGN_UP_WINDOW_MINUTES = 60;

const STUDENT_LOOKUP_MAX_REQUESTS = 30;
const STUDENT_LOOKUP_WINDOW_MINUTES = 15;

interface LimiterParams {
    limit: number;
    windowMinutes: number;
    skipSuccessfulRequests: boolean;
    message: string;
    // Sin keyGenerator la clave es la IP (agrupando IPv6 por /56)
    keyGenerator?: (req: Request) => string;
    // Sin requestWasSuccessful, con skipSuccessfulRequests solo se descuentan las respuestas < 400
    requestWasSuccessful?: (req: Request, res: Response) => boolean;
}

const createLimiter = (params: LimiterParams): RateLimitRequestHandler => {
    const { limit, windowMinutes, skipSuccessfulRequests, message, keyGenerator, requestWasSuccessful } = params;

    return rateLimit({
        windowMs: windowMinutes * MS_PER_MINUTE,
        limit,
        skipSuccessfulRequests,
        keyGenerator,
        requestWasSuccessful,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        statusCode: TOO_MANY_REQUESTS_STATUS,
        message: { status: TOO_MANY_REQUESTS_STATUS, message }
    });
};

const PASSWORD_ATTEMPT_MESSAGE = `Demasiados intentos fallidos. Por favor, inténtalo de nuevo en ${PASSWORD_ATTEMPT_WINDOW_MINUTES} minutos`;

// El 403 EMAIL_NOT_VERIFIED solo sale con la contraseña correcta: no es un intento fallido
const loginRequestWasSuccessful = (_req: Request, res: Response): boolean => res.statusCode < 400 || res.statusCode === 403;

export const loginIpLimiter = createLimiter({
    limit: LOGIN_IP_MAX_FAILURES,
    windowMinutes: PASSWORD_ATTEMPT_WINDOW_MINUTES,
    skipSuccessfulRequests: true,
    message: PASSWORD_ATTEMPT_MESSAGE,
    requestWasSuccessful: loginRequestWasSuccessful
});

// Por IP + mail: agotar el cupo de una cuenta no bloquea a otros profesores que entran desde la misma red.
// ipKeyGenerator agrupa las IPv6 por /56 (rotar dentro del bloque no da cupo nuevo); req.ip solo falta con el socket cerrado.
// Un email que no es texto no tira acá: el controller responde su 400 de validación
export const loginAttemptLimiter = createLimiter({
    limit: PASSWORD_MAX_FAILED_ATTEMPTS,
    windowMinutes: PASSWORD_ATTEMPT_WINDOW_MINUTES,
    skipSuccessfulRequests: true,
    message: PASSWORD_ATTEMPT_MESSAGE,
    requestWasSuccessful: loginRequestWasSuccessful,
    keyGenerator: (req) => `${ipKeyGenerator(req.ip ?? '')}:${normalizeEmailKey(req.body?.email)}`
});

// Por IP + professorId, con cupo separado del login
export const profileUpdateAttemptLimiter = createLimiter({
    limit: PASSWORD_MAX_FAILED_ATTEMPTS,
    windowMinutes: PASSWORD_ATTEMPT_WINDOW_MINUTES,
    skipSuccessfulRequests: true,
    message: PASSWORD_ATTEMPT_MESSAGE,
    keyGenerator: (req) => `${ipKeyGenerator(req.ip ?? '')}:${req.params['professorId'] ?? ''}`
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

// Cuenta todos los pedidos aunque respondan 200: el cooldown frena los mails a un mismo profesor, esto los pedidos por IP
export const emailVerificationResendLimiter = createLimiter({
    limit: EMAIL_VERIFICATION_RESEND_MAX_REQUESTS,
    windowMinutes: EMAIL_VERIFICATION_RESEND_WINDOW_MINUTES,
    skipSuccessfulRequests: false,
    message: `Demasiadas solicitudes de reenvío del email de verificación. Por favor, inténtalo de nuevo en ${EMAIL_VERIFICATION_RESEND_WINDOW_MINUTES} minutos`
});

// Frena la adivinación de tokens: solo cuentan los rechazados
export const verifyEmailLimiter = createLimiter({
    limit: EMAIL_VERIFICATION_MAX_FAILED_ATTEMPTS,
    windowMinutes: EMAIL_VERIFICATION_WINDOW_MINUTES,
    skipSuccessfulRequests: true,
    message: `Demasiados intentos fallidos de verificación del email. Por favor, inténtalo de nuevo en ${EMAIL_VERIFICATION_WINDOW_MINUTES} minutos`
});

// Cada registro manda un mail: cuenta todos los pedidos, salgan bien o no
export const signUpLimiter = createLimiter({
    limit: SIGN_UP_MAX_REQUESTS,
    windowMinutes: SIGN_UP_WINDOW_MINUTES,
    skipSuccessfulRequests: false,
    message: `Demasiados registros desde esta red. Por favor, inténtalo de nuevo en ${SIGN_UP_WINDOW_MINUTES} minutos`
});

// Frena la enumeración de alumnos por DNI: cuenta todas las búsquedas, encuentren o no
export const studentLookupLimiter = createLimiter({
    limit: STUDENT_LOOKUP_MAX_REQUESTS,
    windowMinutes: STUDENT_LOOKUP_WINDOW_MINUTES,
    skipSuccessfulRequests: false,
    message: `Demasiadas búsquedas de alumnos por DNI. Por favor, inténtalo de nuevo en ${STUDENT_LOOKUP_WINDOW_MINUTES} minutos`
});
