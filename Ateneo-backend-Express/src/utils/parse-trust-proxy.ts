/**
 * Convierte TRUST_PROXY en la cantidad de proxies delante de la app
 * Solo admite enteros >= 1: "true" haría que Express tome la IP que el cliente declare en X-Forwarded-For
 */
export function parseTrustProxy(value: string): number {
    if (!/^[1-9]\d*$/.test(value)) {
        throw new Error(
            `TRUST_PROXY inválida ("${value}"): debe ser un entero mayor o igual a 1 (cantidad de proxies delante de la app) o quedar vacía. No se admite "true" porque permite falsear la IP con X-Forwarded-For`
        );
    }

    return Number(value);
}
