import { GetProfessorByEmailHelper } from 'src/helpers/professor/get-professor-by-email-helper';
import { ResendVerificationHelper } from 'src/helpers/professor/resend-verification-helper';
import { SendVerificationEmailHelper } from 'src/helpers/professor/send-verification-email-helper';
import {
    EMAIL_VERIFICATION_RESEND_COOLDOWN_MS,
    EMAIL_VERIFICATION_TTL_MS,
    generateEmailVerificationToken
} from 'src/utils/generate-email-verification-token';
import { normalizeEmail } from 'src/utils/normalize-email';

export interface ResendVerificationControllerParams {
    email: unknown;
}

// No informa el resultado: el handler responde lo mismo exista o no el email, esté verificado o dentro del cooldown
export const ResendVerificationController = async (params: ResendVerificationControllerParams): Promise<void> => {
    const professor = await GetProfessorByEmailHelper(normalizeEmail(params.email));

    if (!professor) {
        return;
    }

    const { token, tokenHash } = generateEmailVerificationToken();
    const now = Date.now();

    const renewed = await ResendVerificationHelper({
        professorId: professor.id,
        tokenHash,
        expiresAt: new Date(now + EMAIL_VERIFICATION_TTL_MS),
        sentAt: new Date(now),
        lastSentAtOrBefore: new Date(now - EMAIL_VERIFICATION_RESEND_COOLDOWN_MS)
    });

    if (!renewed) {
        return;
    }

    // Sin await: la respuesta no espera a Brevo, así su demora no delata qué emails están registrados y pendientes
    void SendVerificationEmailHelper({ email: professor.email, firstName: professor.firstName, lastName: professor.lastName, token }).catch(
        (error: unknown) => {
            console.error('No se pudo reenviar el email de verificación:', error);
        }
    );
};
