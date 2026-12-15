import { AssertResetCodeController } from 'src/controllers/professor/assert-reset-code-controller';
import { ResetPasswordHelper } from 'src/helpers/professor/reset-password-helper';
import { ValidationError } from 'src/utils/custom-errors';
import { normalizeEmail } from 'src/utils/normalize-email';
import bcrypt from 'bcrypt';

export interface ResetPasswordControllerParams {
    email: string;
    code: string;
    newPassword: string;
}

export const ResetPasswordController = async (params: ResetPasswordControllerParams): Promise<void> => {
    const { code, newPassword } = params;

    // Validar que la contraseña tenga al menos 6 caracteres
    if (!newPassword || newPassword.length < 6) {
        throw new ValidationError('La contraseña debe tener al menos 6 caracteres');
    }

    const email = normalizeEmail(params.email);
    // El intento que reserva un código correcto no se devuelve: el reseteo deja el contador en 0
    await AssertResetCodeController(email, code);

    // Hashear la nueva contraseña
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Actualizar la contraseña y limpiar los campos de reseteo
    await ResetPasswordHelper({
        email: email,
        hashedPassword: hashedPassword
    });
};
