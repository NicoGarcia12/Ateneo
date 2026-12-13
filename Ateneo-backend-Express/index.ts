import dotenv from 'dotenv';
dotenv.config();

import app from './src/app';

const MIN_JWT_SECRET_LENGTH = 32;
const jwtSecretKey = process.env['JWT_SECRET_KEY'];

if (!jwtSecretKey || jwtSecretKey.length < MIN_JWT_SECRET_LENGTH) {
    console.error(
        `JWT_SECRET_KEY no está definida o tiene menos de ${MIN_JWT_SECRET_LENGTH} caracteres. Configúrala en el .env para iniciar el servidor.`
    );
    process.exit(1);
}

if (process.env['NODE_ENV'] === 'production') {
    // Sin URL_BASE, cors({ origin }) responde Access-Control-Allow-Origin: * a cualquier origen; el navegador compara el origen
    // tal cual, así que una barra final o una ruta harían que CORS rechace al front
    const urlBase = process.env['URL_BASE']?.trim();
    if (!urlBase) {
        console.error('URL_BASE no está definida. En producción es obligatoria: es el único origen que CORS deja llamar a la API.');
        process.exit(1);
    }
    const parsedUrlBase = URL.parse(urlBase);
    if (parsedUrlBase?.protocol !== 'https:' || parsedUrlBase.origin !== urlBase) {
        console.error(`URL_BASE ("${urlBase}") tiene que ser el origen https exacto del front, sin barra final ni ruta (https://dominio).`);
        process.exit(1);
    }
    // Sin TRUST_PROXY, detrás del proxy de Render todos los pedidos llegan con la IP del proxy y los limitadores cuentan a todos juntos
    if (!process.env['TRUST_PROXY']?.trim()) {
        console.error('TRUST_PROXY no está definida. En producción es obligatoria: es la cantidad de proxies delante de la app.');
        process.exit(1);
    }
}

const PORT = process.env['PORT'] || 3001;

app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
});
