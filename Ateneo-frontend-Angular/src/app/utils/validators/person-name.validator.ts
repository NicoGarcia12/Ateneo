import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export const PERSON_NAME_MAX_LENGTH = 50;

const LINE_BREAK_OR_TAG_REGEX = /[\r\n<]/;
const URL_REGEX = /:\/\/|www\./i;

/**
 * Validador para nombres y apellidos, alineado con el back:
 * - Recortado, entre 1 y 50 caracteres
 * - Sin saltos de línea ni `<`
 * - Sin URLs (`://` o `www.`)
 */
export function personNameValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
        if (!control.value) {
            return null; // Si está vacío, lo maneja el Validators.required
        }

        const value = String(control.value);
        const trimmed = value.trim();

        if (!trimmed) {
            return { blankName: true };
        }
        if (trimmed.length > PERSON_NAME_MAX_LENGTH) {
            return { nameTooLong: { max: PERSON_NAME_MAX_LENGTH } };
        }
        if (LINE_BREAK_OR_TAG_REGEX.test(value)) {
            return { invalidNameCharacters: true };
        }
        if (URL_REGEX.test(value)) {
            return { nameContainsUrl: true };
        }
        return null;
    };
}
