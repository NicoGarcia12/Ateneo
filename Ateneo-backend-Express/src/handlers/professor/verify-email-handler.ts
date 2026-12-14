import { Request, Response } from 'express';
import { VerifyEmailController } from 'src/controllers/professor/verify-email-controller';
import { handleControllerError } from 'src/utils/error-handler';

export const VerifyEmailHandler = async (req: Request, res: Response): Promise<Response> => {
    try {
        const { token } = req.body;

        await VerifyEmailController({ token });

        return res.status(200).json({
            message: 'Email verificado correctamente. Ya puedes iniciar sesión'
        });
    } catch (error) {
        return handleControllerError(error, res);
    }
};
