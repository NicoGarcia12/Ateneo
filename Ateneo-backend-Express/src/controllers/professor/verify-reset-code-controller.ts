import { AssertResetCodeController } from 'src/controllers/professor/assert-reset-code-controller';
import { ReleaseResetCodeAttemptHelper } from 'src/helpers/professor/reset-code-attempt-helper';
import { normalizeEmail } from 'src/utils/normalize-email';

export interface VerifyResetCodeControllerParams {
    email: string;
    code: string;
}

export interface VerifyResetCodeControllerResponse {
    valid: boolean;
    message: string;
}

export const VerifyResetCodeController = async (params: VerifyResetCodeControllerParams): Promise<VerifyResetCodeControllerResponse> => {
    const { code } = params;

    const email = normalizeEmail(params.email);
    await AssertResetCodeController(email, code);
    // Verificar el código correcto no consume cupo: el reseteo que sigue lo vuelve a comparar
    await ReleaseResetCodeAttemptHelper(email, code);

    return {
        valid: true,
        message: 'Código verificado correctamente'
    };
};
