import { Request, Response } from 'express';
import { SignUpProfessorController } from 'src/controllers/professor/sign-up-professor-controller';
import { handleControllerError } from 'src/utils/error-handler';
import { ValidationError } from 'src/utils/custom-errors';

const NAME_MAX_LENGTH = 50;
// Saltos de línea, "<" y enlaces: el nombre va en el saludo de los mails y en la app, solo como texto plano
const FORBIDDEN_NAME_CONTENT = /[\r\n\u2028\u2029<]|:\/\/|www\./i;

const parseName = (value: unknown, label: string): string => {
    if (typeof value !== 'string') {
        throw new ValidationError(`${label} debe ser un texto`);
    }
    const name = value.trim();
    if (name.length < 1 || name.length > NAME_MAX_LENGTH) {
        throw new ValidationError(`${label} debe tener entre 1 y ${NAME_MAX_LENGTH} caracteres`);
    }
    if (FORBIDDEN_NAME_CONTENT.test(name)) {
        throw new ValidationError(`${label} no puede contener saltos de línea, el carácter "<" ni enlaces`);
    }
    return name;
};

export const SignUpProfessorHandler = async (req: Request, res: Response): Promise<Response> => {
    try {
        const { email, firstName, lastName, password } = req.body;
        if (!email || !firstName || !lastName || !password) {
            throw new ValidationError('Faltan campos obligatorios');
        }
        await SignUpProfessorController({
            email,
            password,
            firstName: parseName(firstName, 'El nombre'),
            lastName: parseName(lastName, 'El apellido')
        });

        // Sin token de sesión: el login recién funciona después de verificar el email
        return res.status(201).json({
            message: 'Te enviamos un email para verificar tu cuenta. Abre el enlace para activarla antes de iniciar sesión'
        });
    } catch (error) {
        return handleControllerError(error, res);
    }
};
