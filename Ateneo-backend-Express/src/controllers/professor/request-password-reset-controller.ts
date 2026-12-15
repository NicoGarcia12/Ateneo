import { GetPasswordResetRecipientHelper } from 'src/helpers/professor/get-password-reset-recipient-helper';
import { DiscardResetCodeHelper, UpdateResetCodeHelper } from 'src/helpers/professor/update-reset-code-helper';
import { generateResetPasswordCode, isResetRequestOnCooldown } from 'src/utils/generate-reset-password-code';
import { generateResetPasswordEmailHtml } from 'src/utils/generate-reset-password-email-html';
import { sendEmail } from 'src/utils/email-service';
import { NotFoundError, InternalError } from 'src/utils/custom-errors';
import { normalizeEmail } from 'src/utils/normalize-email';

export interface RequestPasswordResetControllerParams {
    email: string;
}

export const RequestPasswordResetController = async (params: RequestPasswordResetControllerParams): Promise<void> => {
    const { email } = params;

    // Buscar profesor por email
    const professor = await GetPasswordResetRecipientHelper(normalizeEmail(email));

    if (!professor) {
        throw new NotFoundError('No se encontró un profesor con ese email');
    }

    // Dentro de la espera se responde como un pedido normal: el código vigente sigue sirviendo y no se manda otro mail.
    // Este chequeo solo evita la escritura; con pedidos simultáneos la espera la garantiza UpdateResetCodeHelper
    if (professor.resetPasswordCodeCreatedAt && isResetRequestOnCooldown(professor.resetPasswordCodeCreatedAt)) {
        return;
    }

    // Generar código de reseteo
    const resetCode = generateResetPasswordCode();
    const now = new Date();

    // Actualizar la base de datos con el código y la fecha; si otro pedido ya guardó uno dentro de la espera, no se manda mail
    const stored = await UpdateResetCodeHelper({
        professorId: professor.id,
        resetPasswordCode: resetCode,
        resetPasswordCodeCreatedAt: now
    });
    if (!stored) {
        return;
    }

    // Generar el HTML del email
    const emailHtml = generateResetPasswordEmailHtml(`${professor.firstName} ${professor.lastName}`, resetCode);

    // Enviar el email
    try {
        await sendEmail({
            to: [{ email: professor.email, name: `${professor.firstName} ${professor.lastName}` }],
            subject: 'Código de Reseteo de Contraseña - Ateneo',
            htmlContent: emailHtml
        });
    } catch (error) {
        await DiscardResetCodeHelper(professor.id, now);
        throw new InternalError('Error al enviar el email de reseteo de contraseña');
    }
};
