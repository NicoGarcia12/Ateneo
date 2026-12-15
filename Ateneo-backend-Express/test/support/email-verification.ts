import { createHash, randomBytes } from 'crypto';
import bcrypt from 'bcrypt';
import type { Response } from 'supertest';
import type { SendEmailParams } from 'src/utils/email-service';
import type { FakeDb, Row } from './fake-prisma';
import { TEST_URL_BASE } from './constants';
import { BCRYPT_TEST_ROUNDS, ProfessorFixture } from './fixtures';

// Profesor que se registró y todavía no abrió el link del mail (emailVerifiedAt null); el seed no lo inserta
export const unverifiedProfessor: ProfessorFixture = {
    id: 'professor-unverified',
    firstName: 'Ulises',
    lastName: 'Ruiz',
    email: 'ulises@ateneo.test',
    password: 'clave-ulises-123',
    role: 'PROFESSOR'
};

export const VERIFICATION_DATA_FIELDS = ['emailVerificationTokenHash', 'emailVerificationExpiresAt', 'emailVerificationSentAt'] as const;

const MS_PER_HOUR = 60 * 60 * 1000;
const VERIFICATION_LINK_PREFIX = `${TEST_URL_BASE}/verify-email?token=`;

// La base guarda solo el SHA-256 en hex del token que viaja en el mail
export const hashVerificationToken = (token: string): string => createHash('sha256').update(token).digest('hex');

export const newVerificationToken = (): string => randomBytes(32).toString('base64url');

// Token pendiente que vence dentro de una hora y se mandó hace una hora (fuera del cooldown de reenvío); overrides pisa cualquier columna.
// Devuelve el token en claro, el que el profesor tendría en el mail
export const insertUnverifiedProfessor = (db: FakeDb, overrides: Row = {}): string => {
    const token = newVerificationToken();
    const now = Date.now();
    db.insert('professor', {
        ...unverifiedProfessor,
        password: bcrypt.hashSync(unverifiedProfessor.password, BCRYPT_TEST_ROUNDS),
        emailActivated: true,
        emailVerifiedAt: null,
        emailVerificationTokenHash: hashVerificationToken(token),
        emailVerificationExpiresAt: new Date(now + MS_PER_HOUR),
        emailVerificationSentAt: new Date(now - MS_PER_HOUR),
        ...overrides
    });
    return token;
};

// Recibe el mail que capturó el mock de sendEmail; undefined si la app no mandó ninguno
export const verificationTokenFromEmail = (email: SendEmailParams | undefined): string => {
    if (!email) throw new Error('La app no mandó el mail de verificación');
    const start = email.htmlContent.indexOf(VERIFICATION_LINK_PREFIX);
    if (start === -1) throw new Error(`El mail no trae el link ${VERIFICATION_LINK_PREFIX}<token>`);
    return /^[A-Za-z0-9_-]*/.exec(email.htmlContent.slice(start + VERIFICATION_LINK_PREFIX.length))?.[0] ?? '';
};

// Fecha escrita por la app durante el request: entre los instantes medidos antes y después, más el desplazamiento esperado
export const expectDateWithin = (value: unknown, beforeMs: number, afterMs: number, offsetMs = 0): void => {
    expect(value).toBeInstanceOf(Date);
    const time = (value as Date).getTime();
    expect(time).toBeGreaterThanOrEqual(beforeMs + offsetMs);
    expect(time).toBeLessThanOrEqual(afterMs + offsetMs);
};

// Header draft-8 que emite express-rate-limit: RateLimit-Policy: "<nombre>"; q=<cupo>; w=<ventana en segundos>; pk=...
export const expectRateLimitPolicy = (response: Response, limit: number, windowSeconds: number): void => {
    expect(String(response.headers['ratelimit-policy'])).toMatch(new RegExp(`\\bq=${limit}; w=${windowSeconds};`));
};

export const expectVerificationDataCleared = (professor: Row | undefined): void => {
    for (const field of VERIFICATION_DATA_FIELDS) expect(professor?.[field]).toBeNull();
};
