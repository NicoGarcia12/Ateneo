import { rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const VARIABLE = 'API_BASE_URL';
const outputFile = fileURLToPath(new URL('../src/environments/environment.prod.ts', import.meta.url));

function fail(message) {
    console.error(`\n[${VARIABLE}] ${message}\n`);
    process.exit(1);
}

// Si la validación falla, que un `ng build` posterior no tome un valor viejo.
rmSync(outputFile, { force: true });

const rawValue = (process.env[VARIABLE] ?? '').trim();
if (!rawValue) {
    fail(
        `Falta la variable de entorno ${VARIABLE}. El build de producción necesita la URL pública de la API, ` +
            `por ejemplo ${VARIABLE}=https://<tu-api>.onrender.com. En Vercel cargala en Settings → Environment Variables.`
    );
}

let url;
try {
    url = new URL(rawValue);
} catch {
    fail(`"${rawValue}" no es una URL válida. Usá la URL completa, por ejemplo https://<tu-api>.onrender.com.`);
}

if (url.protocol !== 'https:') {
    fail(`"${rawValue}" tiene que usar https://: el front se sirve por HTTPS y el navegador bloquea pedidos a una API por http://.`);
}
if (url.username || url.password || url.search || url.hash) {
    fail(`"${rawValue}" no puede llevar credenciales, query string ni #fragmento: solo el origen y, si hace falta, el prefijo de rutas.`);
}

const apiBaseUrl = `${url.origin}${url.pathname.replace(/\/+$/, '')}`;

writeFileSync(
    outputFile,
    `// Generado por scripts/generate-prod-environment.mjs a partir de ${VARIABLE}. No editar ni versionar.\n` +
        `export const environment = {\n    production: true,\n    apiBaseUrl: ${JSON.stringify(apiBaseUrl)}\n};\n`
);

console.log(`[${VARIABLE}] environment.prod.ts generado con apiBaseUrl=${apiBaseUrl}`);
