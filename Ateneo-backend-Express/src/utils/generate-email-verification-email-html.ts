import { EMAIL_VERIFICATION_TTL_MS } from 'src/utils/generate-email-verification-token';
import { escapeHtml } from 'src/utils/escape-html';

const MS_PER_HOUR = 60 * 60 * 1000;
const EMAIL_VERIFICATION_TTL_HOURS = EMAIL_VERIFICATION_TTL_MS / MS_PER_HOUR;

/**
 * Genera el contenido HTML para el email de verificación de la cuenta
 */
export function generateEmailVerificationEmailHtml(professorName: string, verificationLink: string): string {
    const link = escapeHtml(verificationLink);

    return `
        <!DOCTYPE html>
        <html lang="es">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Verificá tu email</title>
            <style>
                body {
                    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                    background-color: #f4f4f4;
                    margin: 0;
                    padding: 0;
                }
                .email-container {
                    max-width: 600px;
                    margin: 0 auto;
                    background-color: #ffffff;
                    padding: 20px;
                    border-radius: 10px;
                    box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
                }
                .content {
                    padding: 30px 20px;
                }
                h1 {
                    color: #333;
                    font-size: 24px;
                    margin-bottom: 20px;
                }
                p {
                    color: #555;
                    font-size: 16px;
                    line-height: 1.6;
                    margin-bottom: 15px;
                }
                .button-container {
                    text-align: center;
                    margin: 30px 0;
                }
                .button {
                    display: inline-block;
                    background-color: #1976d2;
                    color: #ffffff;
                    text-decoration: none;
                    font-weight: bold;
                    padding: 14px 28px;
                    border-radius: 6px;
                }
                .link {
                    word-break: break-all;
                    font-size: 14px;
                }
                .warning {
                    background-color: #fff3cd;
                    border-left: 4px solid #ffc107;
                    padding: 15px;
                    margin: 20px 0;
                    border-radius: 4px;
                }
                .warning p {
                    margin: 0;
                    color: #856404;
                    font-size: 14px;
                }
            </style>
        </head>
        <body>
            <div class="email-container">
                <div class="content">
                    <h1>Verificá tu email</h1>
                    <p>Hola <strong>${escapeHtml(professorName)}</strong>,</p>
                    <p>Gracias por registrarte en Ateneo. Para activar tu cuenta, confirmá que este email es tuyo:</p>

                    <div class="button-container">
                        <a class="button" href="${link}">Verificar mi email</a>
                    </div>

                    <p>Si el botón no funciona, copiá y pegá este enlace en tu navegador:</p>
                    <p class="link"><a href="${link}">${link}</a></p>

                    <div class="warning">
                        <p><strong>⚠️ Importante:</strong> Este enlace es válido por <strong>${EMAIL_VERIFICATION_TTL_HOURS} horas</strong> y solo puede usarse una vez. Si no creaste una cuenta en Ateneo, simplemente ignorá este correo.</p>
                    </div>

                    <p>Saludos cordiales,<br>
                    <strong>El equipo de Ateneo</strong></p>
                </div>
            </div>
        </body>
        </html>
    `;
}
