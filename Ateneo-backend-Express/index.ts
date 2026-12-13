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

const PORT = process.env['PORT'] || 3000;

app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
});
