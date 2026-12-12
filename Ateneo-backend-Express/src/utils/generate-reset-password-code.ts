import crypto from 'crypto';

export const RESET_CODE_VALIDITY_MINUTES = 15;

/**
 * Genera un código de reseteo de contraseña de 6 dígitos con el generador aleatorio criptográfico
 */
export function generateResetPasswordCode(): string {
    return crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
}

/**
 * Verifica si un código de reseteo aún es válido (no ha expirado)
 * El código expira después de RESET_CODE_VALIDITY_MINUTES minutos
 */
export function isResetCodeValid(createdAt: Date): boolean {
    const now = new Date();
    const diffMinutes = (now.getTime() - createdAt.getTime()) / (1000 * 60);
    return diffMinutes <= RESET_CODE_VALIDITY_MINUTES;
}
