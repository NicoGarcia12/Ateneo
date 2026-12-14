import crypto from 'crypto';

export const RESET_CODE_VALIDITY_MINUTES = 15;
// Fallidos (entre verify-reset-code y reset-password) que invalidan el código vigente, sin importar desde qué IP lleguen
export const MAX_RESET_CODE_ATTEMPTS = 5;
// Mientras el código vigente sea más nuevo que esto, un pedido de reseteo no genera otro ni manda mail
export const RESET_REQUEST_COOLDOWN_MS = 60_000;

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

export function isResetRequestOnCooldown(createdAt: Date): boolean {
    return Date.now() - createdAt.getTime() < RESET_REQUEST_COOLDOWN_MS;
}
