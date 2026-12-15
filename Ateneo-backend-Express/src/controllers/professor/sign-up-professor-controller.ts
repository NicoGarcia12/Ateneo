import { SignUpProfessorHelper } from 'src/helpers/professor/sign-up-professor-helper';
import bcrypt from 'bcrypt';
import { InternalError, ConflictError } from 'src/utils/custom-errors';
import { GetProfessorByEmailController } from 'src/controllers/professor/get-professor-by-email-controller';
import { normalizeEmail } from 'src/utils/normalize-email';
import { SendVerificationEmailHelper } from 'src/helpers/professor/send-verification-email-helper';
import { EMAIL_VERIFICATION_TTL_MS, generateEmailVerificationToken } from 'src/utils/generate-email-verification-token';

export interface SignUpProfessorControllerParams {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
}

export const SignUpProfessorController = async (params: SignUpProfessorControllerParams): Promise<void> => {
    const email = normalizeEmail(params.email);
    const password = await bcrypt.hash(params.password, 10);

    try {
        await GetProfessorByEmailController({ email });
        throw new ConflictError('El email ya está registrado');
    } catch (error: any) {
        if (error.name !== 'NotFoundError') {
            throw error;
        }
    }

    const { firstName, lastName } = params;
    const { token, tokenHash } = generateEmailVerificationToken();
    const now = Date.now();

    await SignUpProfessorHelper({
        email,
        password,
        firstName,
        lastName,
        emailVerificationTokenHash: tokenHash,
        emailVerificationExpiresAt: new Date(now + EMAIL_VERIFICATION_TTL_MS),
        emailVerificationSentAt: new Date(now)
    });

    // La cuenta ya existe: si el mail no sale, el profesor lo pide de nuevo con resend-verification
    try {
        await SendVerificationEmailHelper({ email, firstName, lastName, token });
    } catch (error) {
        console.error('No se pudo enviar el email de verificación del registro:', error);
    }
};
