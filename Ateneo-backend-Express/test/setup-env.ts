import { TEST_JWT_SECRET, TEST_URL_BASE } from './support/constants';

// Se setea antes de importar la app: dotenv está mockeado y nunca lee el .env real
process.env['JWT_SECRET_KEY'] = TEST_JWT_SECRET;
process.env['URL_BASE'] = TEST_URL_BASE;
