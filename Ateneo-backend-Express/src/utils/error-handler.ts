import { Response } from 'express';

export const handleControllerError = (error: any, res: Response): Response => {
    const statusCode = error.statusCode || 500;

    if (statusCode >= 500) {
        console.error('Error en controlador:', error);
    }

    const message = statusCode === 500 ? 'Error interno del servidor' : error.message;

    return res.status(statusCode).json({ status: statusCode, message });
};
