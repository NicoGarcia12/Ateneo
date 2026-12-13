const BREVO_SEND_URL = 'https://api.brevo.com/v3/smtp/email';
const DEFAULT_FROM_NAME = 'Ateneo';
const BREVO_TIMEOUT_MS = 10_000;
const MAX_LOGGED_MESSAGE_LENGTH = 200;

export interface SendEmailParams {
    to: { email: string; name: string }[];
    subject: string;
    htmlContent: string;
}

const requireEnv = (name: string): string => {
    const value = process.env[name];
    if (!value) {
        throw new Error(`La variable de entorno ${name} debe estar configurada para enviar emails`);
    }
    return value;
};

// Solo el code de Brevo o un message corto: el body completo puede traer datos del envío
const describeBrevoError = async (response: Response): Promise<string> => {
    const text = await response.text().catch(() => '');
    try {
        const { code, message } = JSON.parse(text) as { code?: unknown; message?: unknown };
        if (typeof code === 'string') {
            return `code ${code}`;
        }
        return typeof message === 'string' ? message.slice(0, MAX_LOGGED_MESSAGE_LENGTH) : '';
    } catch {
        return text.slice(0, MAX_LOGGED_MESSAGE_LENGTH);
    }
};

export const sendEmail = async (params: SendEmailParams): Promise<void> => {
    const { to, subject, htmlContent } = params;

    const apiKey = requireEnv('BREVO_API_KEY');
    const fromEmail = requireEnv('MAIL_FROM_EMAIL');
    const fromName = process.env['MAIL_FROM_NAME'] || DEFAULT_FROM_NAME;
    // Sin dominio propio Brevo reescribe el remitente: las respuestas tienen que ir a una casilla real
    const replyTo = process.env['MAIL_REPLY_TO'] || fromEmail;

    let response: Response;
    try {
        response = await fetch(BREVO_SEND_URL, {
            method: 'POST',
            headers: {
                'api-key': apiKey,
                'content-type': 'application/json',
                accept: 'application/json'
            },
            body: JSON.stringify({
                sender: { email: fromEmail, name: fromName },
                to: to.map(({ email, name }) => (name ? { email, name } : { email })),
                subject,
                htmlContent,
                replyTo: { email: replyTo }
            }),
            signal: AbortSignal.timeout(BREVO_TIMEOUT_MS)
        });
    } catch (error) {
        throw new Error('No se pudo enviar el email: falló la llamada a Brevo', { cause: error });
    }

    if (!response.ok) {
        const detail = await describeBrevoError(response);
        console.error(`Brevo rechazó el envío del email (HTTP ${response.status})${detail ? `: ${detail}` : ''}`);
        throw new Error(`No se pudo enviar el email: Brevo respondió HTTP ${response.status}`);
    }
};
