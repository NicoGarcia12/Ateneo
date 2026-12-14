import { sendEmail } from 'src/utils/email-service';
import { generateEmailVerificationEmailHtml } from 'src/utils/generate-email-verification-email-html';

export interface SendVerificationEmailParams {
    email: string;
    firstName: string;
    lastName: string;
    token: string;
}

// URL_BASE es el origen del front: la página /verify-email toma el token del query string y llama a POST /professors/verify-email
const buildVerificationLink = (token: string): string => {
    const urlBase = process.env['URL_BASE']?.trim();
    if (!urlBase) {
        throw new Error('La variable de entorno URL_BASE debe estar configurada para armar el link de verificación del email');
    }
    return `${urlBase}/verify-email?token=${token}`;
};

export const SendVerificationEmailHelper = async (params: SendVerificationEmailParams): Promise<void> => {
    const { email, firstName, lastName, token } = params;
    const name = `${firstName} ${lastName}`;

    await sendEmail({
        to: [{ email, name }],
        subject: 'Verificá tu email - Ateneo',
        htmlContent: generateEmailVerificationEmailHtml(name, buildVerificationLink(token))
    });
};
