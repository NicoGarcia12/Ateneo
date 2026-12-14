import { Request, Response } from 'express';
import { ResendVerificationController } from 'src/controllers/professor/resend-verification-controller';
import { handleControllerError } from 'src/utils/error-handler';

export const ResendVerificationHandler = async (req: Request, res: Response): Promise<Response> => {
    try {
        const { email } = req.body;

        await ResendVerificationController({ email });

        return res.status(200).json({
            message: 'Si el email está registrado y pendiente de verificación, te enviaremos un nuevo enlace'
        });
    } catch (error) {
        return handleControllerError(error, res);
    }
};
