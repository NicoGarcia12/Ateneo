import crypto from 'crypto';

export const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
export const EMAIL_VERIFICATION_RESEND_COOLDOWN_MS = 60 * 1000;

const EMAIL_VERIFICATION_TOKEN_BYTES = 32;

export interface EmailVerificationToken {
    // Viaja solo en el link del mail
    token: string;
    // Lo único que se guarda en la base
    tokenHash: string;
}

export const hashEmailVerificationToken = (token: string): string => crypto.createHash('sha256').update(token).digest('hex');

export const generateEmailVerificationToken = (): EmailVerificationToken => {
    const token = crypto.randomBytes(EMAIL_VERIFICATION_TOKEN_BYTES).toString('base64url');
    return { token, tokenHash: hashEmailVerificationToken(token) };
};
