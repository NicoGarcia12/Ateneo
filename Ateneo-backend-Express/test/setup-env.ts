import { TEST_JWT_SECRET } from './support/constants';

// Se setea antes de importar la app: dotenv está mockeado y nunca lee el .env real
process.env['JWT_SECRET_KEY'] = TEST_JWT_SECRET;
