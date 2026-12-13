const HTML_ESCAPES: Readonly<Record<string, string>> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
};

// Todo dato cargado por usuarios que se interpola en el HTML de un PDF o de un mail pasa por acá
export const escapeHtml = (value: string | number | bigint): string =>
    String(value).replace(/[&<>"']/g, (character) => HTML_ESCAPES[character] ?? character);
