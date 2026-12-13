// index.ts valida JWT_SECRET_KEY y llama a app.listen al importarse: se reemplaza la app por un doble con listen mockeado
// (no se abre ningún puerto) y process.exit corta la ejecución como lo haría el proceso real.
const mockListen = jest.fn<void, [string | number, () => void]>();

jest.mock('src/app', () => ({ __esModule: true, default: { listen: mockListen } }));

class ProcessExit extends Error {
    constructor(readonly code: string | number | null | undefined) {
        super(`process.exit(${String(code)})`);
    }
}

const VALID_JWT_SECRET_KEY = 'a'.repeat(32);
const FRONT_URL = 'https://ateneo.example.app';

interface StartupEnv {
    JWT_SECRET_KEY: string | undefined;
    NODE_ENV?: string;
    URL_BASE?: string;
    TRUST_PROXY?: string;
}

// Cada caso evalúa index.ts desde cero: es un módulo con efectos al importarse.
// Las variables que no se pasan se borran para que el entorno del desarrollador no cambie el resultado.
const startServer = async (variables: StartupEnv): Promise<void> => {
    const env: NodeJS.ProcessEnv = { ...process.env, PORT: '4321' };
    for (const name of ['JWT_SECRET_KEY', 'NODE_ENV', 'URL_BASE', 'TRUST_PROXY'] as const) {
        const value = variables[name];
        if (value === undefined) delete env[name];
        else env[name] = value;
    }
    jest.replaceProperty(process, 'env', env);

    await jest.isolateModulesAsync(async () => {
        await import('../index');
    });
};

describe('Arranque del servidor (index.ts)', () => {
    let exitSpy: jest.SpiedFunction<typeof process.exit>;
    let consoleErrorSpy: jest.SpiedFunction<typeof console.error>;

    beforeEach(() => {
        exitSpy = jest.spyOn(process, 'exit').mockImplementation((code) => {
            throw new ProcessExit(code);
        });
        consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    it.each<[string, string | undefined]>([
        ['sin JWT_SECRET_KEY', undefined],
        ['con JWT_SECRET_KEY de 31 caracteres', 'a'.repeat(31)]
    ])('%s termina con exit(1) sin levantar el puerto', async (_description, jwtSecretKey) => {
        await expect(startServer({ JWT_SECRET_KEY: jwtSecretKey })).rejects.toEqual(new ProcessExit(1));

        expect(exitSpy).toHaveBeenCalledWith(1);
        expect(mockListen).not.toHaveBeenCalled();
    });

    it('con JWT_SECRET_KEY de 32 caracteres levanta el servidor en PORT', async () => {
        await startServer({ JWT_SECRET_KEY: VALID_JWT_SECRET_KEY });

        expect(exitSpy).not.toHaveBeenCalled();
        expect(mockListen).toHaveBeenCalledWith('4321', expect.any(Function));
    });

    // Sin URL_BASE (o vacía) cors({ origin }) responde Access-Control-Allow-Origin: * a cualquier origen
    describe('URL_BASE en producción (NODE_ENV=production)', () => {
        it.each<[string, string | undefined]>([
            ['sin URL_BASE', undefined],
            ['con URL_BASE vacía', '']
        ])('%s termina con exit(1) sin levantar el puerto y avisa qué variable falta', async (_description, urlBase) => {
            await expect(startServer({ JWT_SECRET_KEY: VALID_JWT_SECRET_KEY, NODE_ENV: 'production', URL_BASE: urlBase })).rejects.toEqual(
                new ProcessExit(1)
            );

            expect(exitSpy).toHaveBeenCalledWith(1);
            expect(mockListen).not.toHaveBeenCalled();
            expect(consoleErrorSpy).toHaveBeenCalledWith(expect.stringContaining('URL_BASE'));
        });

        // El navegador compara el origen tal cual: con barra final, ruta o http, CORS rechazaría al front
        it.each<[string, string]>([
            ['http', 'http://ateneo.example.app'],
            ['con barra final', `${FRONT_URL}/`],
            ['con ruta', `${FRONT_URL}/login`],
            ['que no es una URL', 'ateneo.example.app']
        ])('con URL_BASE %s termina con exit(1) sin levantar el puerto y avisa por URL_BASE', async (_description, urlBase) => {
            await expect(
                startServer({ JWT_SECRET_KEY: VALID_JWT_SECRET_KEY, NODE_ENV: 'production', URL_BASE: urlBase, TRUST_PROXY: '1' })
            ).rejects.toEqual(new ProcessExit(1));

            expect(mockListen).not.toHaveBeenCalled();
            expect(consoleErrorSpy).toHaveBeenCalledWith(expect.stringContaining('URL_BASE'));
        });

        it.each<[string, string | undefined]>([
            ['sin TRUST_PROXY', undefined],
            ['con TRUST_PROXY vacía', '']
        ])('%s termina con exit(1) sin levantar el puerto y avisa por TRUST_PROXY', async (_description, trustProxy) => {
            await expect(
                startServer({ JWT_SECRET_KEY: VALID_JWT_SECRET_KEY, NODE_ENV: 'production', URL_BASE: FRONT_URL, TRUST_PROXY: trustProxy })
            ).rejects.toEqual(new ProcessExit(1));

            expect(mockListen).not.toHaveBeenCalled();
            expect(consoleErrorSpy).toHaveBeenCalledWith(expect.stringContaining('TRUST_PROXY'));
        });

        it.each<[string, string]>([
            ['con el origen https exacto', FRONT_URL],
            ['con el origen https rodeado de espacios', `  ${FRONT_URL} `]
        ])('%s y TRUST_PROXY levanta el servidor', async (_description, urlBase) => {
            await startServer({ JWT_SECRET_KEY: VALID_JWT_SECRET_KEY, NODE_ENV: 'production', URL_BASE: urlBase, TRUST_PROXY: '1' });

            expect(exitSpy).not.toHaveBeenCalled();
            expect(mockListen).toHaveBeenCalledWith('4321', expect.any(Function));
        });
    });

    it.each<[string, string | undefined]>([
        ['sin NODE_ENV', undefined],
        ['con NODE_ENV=development', 'development']
    ])('fuera de producción (%s) levanta el servidor aunque falten URL_BASE y TRUST_PROXY', async (_description, nodeEnv) => {
        await startServer({ JWT_SECRET_KEY: VALID_JWT_SECRET_KEY, NODE_ENV: nodeEnv });

        expect(exitSpy).not.toHaveBeenCalled();
        expect(mockListen).toHaveBeenCalledWith('4321', expect.any(Function));
    });

    it('fuera de producción levanta el servidor con URL_BASE http', async () => {
        await startServer({ JWT_SECRET_KEY: VALID_JWT_SECRET_KEY, URL_BASE: 'http://localhost:4200' });

        expect(exitSpy).not.toHaveBeenCalled();
        expect(mockListen).toHaveBeenCalledWith('4321', expect.any(Function));
    });
});
