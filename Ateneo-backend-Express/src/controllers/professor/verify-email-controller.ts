import { VerifyEmailHelper } from 'src/helpers/professor/verify-email-helper';
import { hashEmailVerificationToken } from 'src/utils/generate-email-verification-token';
import { ValidationError } from 'src/utils/custom-errors';

// Un solo mensaje para todo rechazo: no revela si el token existió, venció o ya se usó
const INVALID_VERIFICATION_TOKEN_MESSAGE = 'El enlace de verificación no es válido o ya venció. Solicita uno nuevo';

export interface VerifyEmailControllerParams {
    token: unknown;
}

export const VerifyEmailController = async (params: VerifyEmailControllerParams): Promise<void> => {
    const { token } = params;

    if (typeof token !== 'string' || token === '') {
        throw new ValidationError(INVALID_VERIFICATION_TOKEN_MESSAGE);
    }

    const verified = await VerifyEmailHelper({ tokenHash: hashEmailVerificationToken(token), verifiedAt: new Date() });

    if (!verified) {
        throw new ValidationError(INVALID_VERIFICATION_TOKEN_MESSAGE);
    }
};
