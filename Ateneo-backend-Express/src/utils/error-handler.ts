import { Response } from 'express';

interface ControllerErrorFields {
    statusCode?: unknown;
    message?: unknown;
    // Identificador estable para que el cliente distinga un error de otro con el mismo status (por ejemplo EMAIL_NOT_VERIFIED)
    code?: unknown;
}

export const handleControllerError = (error: unknown, res: Response): Response => {
    const fields: ControllerErrorFields = typeof error === 'object' && error !== null ? error : {};
    const statusCode = typeof fields.statusCode === 'number' && fields.statusCode ? fields.statusCode : 500;

    if (statusCode >= 500) {
        console.error('Error en controlador:', error);
    }

    const message = statusCode === 500 ? 'Error interno del servidor' : fields.message;
    // Los errores de Prisma también traen code (P2002...): solo se expone el de un error con status 4xx propio
    const code = statusCode < 500 && typeof fields.code === 'string' ? fields.code : undefined;

    return res.status(statusCode).json(code ? { status: statusCode, code, message } : { status: statusCode, message });
};
