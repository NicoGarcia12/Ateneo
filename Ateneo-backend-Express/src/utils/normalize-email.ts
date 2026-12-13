import { ValidationError } from 'src/utils/custom-errors';

const INVALID_EMAIL_MESSAGE = 'El email es obligatorio y debe ser un texto';

// PostgreSQL compara strings distinguiendo mayúsculas: el email del profesor se guarda y se busca siempre normalizado.
// Recibe el valor crudo del body: si no es un string responde 400 en vez de romper en trim()
export const normalizeEmail = (email: unknown): string => {
    if (typeof email !== 'string') {
        throw new ValidationError(INVALID_EMAIL_MESSAGE);
    }
    return email.trim().toLowerCase();
};
