import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import morgan from 'morgan';
import router from 'src/routes/index-routes';
import { parseTrustProxy } from 'src/utils/parse-trust-proxy';

dotenv.config();

const app = express();
const { URL_BASE, TRUST_PROXY } = process.env;

if (TRUST_PROXY) {
    app.set('trust proxy', parseTrustProxy(TRUST_PROXY));
}

// El body legítimo más grande es el de una clase: description (TEXT, que en PostgreSQL no tiene tope: lo acota este límite) + absentStudents
const BODY_SIZE_LIMIT = '100kb';
const BODY_TOO_LARGE_MESSAGE = 'El contenido enviado supera el tamaño máximo permitido';

// Render lo consulta cada pocos segundos: va antes de morgan, del router y de authenticate, sin limitadores ni consultas a la base
// (si consultara la base, Neon nunca se suspendería)
app.get('/health', (_req: express.Request, res: express.Response) => {
    res.status(200).json({ status: 'ok' });
});

// Middlewares
app.use(morgan('dev'));

// Configuración de CORS (antes de los parsers para que sus errores también lleven los headers de CORS)
app.use(
    cors({
        origin: URL_BASE?.trim()
    })
);

app.use(express.urlencoded({ extended: true, limit: BODY_SIZE_LIMIT }));
app.use(express.json({ limit: BODY_SIZE_LIMIT }));

// Rutas
app.use('/', router);

// Middleware para manejo de errores
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    const status = err.status || 500;
    const message = err.type === 'entity.too.large' ? BODY_TOO_LARGE_MESSAGE : err.message || 'Internal Server Error';
    console.error(`Error ${status}: ${message}`);
    res.status(status).json({
        status,
        message
    });
});

export default app;
