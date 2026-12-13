// index.ts valida JWT_SECRET_KEY y llama a app.listen al importarse: se reemplaza la app por un doble con listen mockeado
// (no se abre ningún puerto) y process.exit corta la ejecución como lo haría el proceso real.
const mockListen = jest.fn<void, [string | number, () => void]>();

jest.mock('src/app', () => ({ __esModule: true, default: { listen: mockListen } }));

class ProcessExit extends Error {
    constructor(readonly code: string | number | null | undefined) {
        super(`process.exit(${String(code)})`);
    }
}

// Cada caso evalúa index.ts desde cero: es un módulo con efectos al importarse
const startServer = async (jwtSecretKey: string | undefined): Promise<void> => {
    const env: NodeJS.ProcessEnv = { ...process.env, PORT: '4321' };
    if (jwtSecretKey === undefined) delete env['JWT_SECRET_KEY'];
    else env['JWT_SECRET_KEY'] = jwtSecretKey;
    jest.replaceProperty(process, 'env', env);

    await jest.isolateModulesAsync(async () => {
        await import('../index');
    });
};

describe('Arranque del servidor (index.ts)', () => {
    let exitSpy: jest.SpiedFunction<typeof process.exit>;

    beforeEach(() => {
        exitSpy = jest.spyOn(process, 'exit').mockImplementation((code) => {
            throw new ProcessExit(code);
        });
        jest.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    it.each<[string, string | undefined]>([
        ['sin JWT_SECRET_KEY', undefined],
        ['con JWT_SECRET_KEY de 31 caracteres', 'a'.repeat(31)]
    ])('%s termina con exit(1) sin levantar el puerto', async (_description, jwtSecretKey) => {
        await expect(startServer(jwtSecretKey)).rejects.toEqual(new ProcessExit(1));

        expect(exitSpy).toHaveBeenCalledWith(1);
        expect(mockListen).not.toHaveBeenCalled();
    });

    it('con JWT_SECRET_KEY de 32 caracteres levanta el servidor en PORT', async () => {
        await startServer('a'.repeat(32));

        expect(exitSpy).not.toHaveBeenCalled();
        expect(mockListen).toHaveBeenCalledWith('4321', expect.any(Function));
    });
});
