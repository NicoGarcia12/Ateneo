import { ValidationError } from 'src/utils/custom-errors';

const INVALID_EMAIL_MESSAGE = 'El email es obligatorio y debe ser un texto';

// PostgreSQL compara strings distinguiendo mayúsculas: el email del profesor se guarda y se busca siempre normalizado.
// Recibe el valor crudo del body: si no es un string responde 400 en vez de romper en trim()
export const normalizeEmail = (email: unknown): string => {
    if (typeof email !== 'string') {
        throw new ValidationError(INVALID_EMAIL_MESSAGE);
    }
    return normalizeEmailKey(email);
};

// Variante que no tira: para claves (limitadores) que se calculan antes de que el controller valide el body
export const normalizeEmailKey = (email: unknown): string => (typeof email === 'string' ? email.trim().toLowerCase() : '');
