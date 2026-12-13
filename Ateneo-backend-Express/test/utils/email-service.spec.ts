import { inspect } from 'node:util';
import type { SendEmailParams } from 'src/utils/email-service';

const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';

const MAIL_ENV = {
    BREVO_API_KEY: 'xkeysib-clave-solo-para-tests',
    MAIL_FROM_EMAIL: 'no-reply@ateneo.test',
    MAIL_FROM_NAME: 'Ateneo',
    MAIL_REPLY_TO: 'docente@ateneo.test'
} as const;

const PARAMS: SendEmailParams = {
    to: [{ email: 'ana@ateneo.test', name: 'Ana Pérez' }],
    subject: 'Código de Reseteo de Contraseña - Ateneo',
    htmlContent: '<p>Tu código es <strong>123456</strong></p>'
};

type FetchMock = jest.SpiedFunction<typeof fetch>;

const brevoResponse = (status: number, body: object): Response =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const sentRequest = (fetchMock: FetchMock, callIndex = 0) => {
    const call = fetchMock.mock.calls[callIndex];
    if (!call) {
        throw new Error(`fetch se llamó ${fetchMock.mock.calls.length} veces; se esperaba la llamada #${callIndex + 1}`);
    }
    const [input, init] = call;
    return {
        url: String(input),
        method: init?.method,
        headers: new Headers(init?.headers),
        signal: init?.signal,
        body: JSON.parse(String(init?.body)) as unknown
    };
};

describe('sendEmail con la API HTTP de Brevo', () => {
    let sendEmail: (params: SendEmailParams) => Promise<void>;
    let fetchMock: FetchMock;

    // Import dinámico tras resetModules: el módulo se carga sin las variables de mail y recién después se setean,
    // así cada test exige que se lean al llamar
    beforeEach(async () => {
        const env: NodeJS.ProcessEnv = { ...process.env };
        for (const name of Object.keys(MAIL_ENV)) {
            delete env[name];
        }
        jest.replaceProperty(process, 'env', env);

        fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async () => brevoResponse(201, { messageId: '<id@relay.brevo.test>' }));

        jest.resetModules();
        ({ sendEmail } = await import('src/utils/email-service'));

        Object.assign(process.env, MAIL_ENV);
    });

    it('hace POST a /v3/smtp/email con la api-key y JSON en los headers', async () => {
        await sendEmail(PARAMS);

        expect(fetchMock).toHaveBeenCalledTimes(1);
        const request = sentRequest(fetchMock);
        expect(request.url).toBe(BREVO_URL);
        expect(request.method).toBe('POST');
        expect(request.headers.get('api-key')).toBe(MAIL_ENV.BREVO_API_KEY);
        expect(request.headers.get('content-type')).toBe('application/json');
        expect(request.headers.get('accept')).toBe('application/json');
    });

    it('corta la llamada a Brevo a los 10 segundos', async () => {
        const timeoutSpy = jest.spyOn(AbortSignal, 'timeout');

        await sendEmail(PARAMS);

        expect(timeoutSpy).toHaveBeenCalledWith(10_000);
        expect(sentRequest(fetchMock).signal).toBe(timeoutSpy.mock.results[0]?.value);
    });

    it.each([
        ['un timeout', new DOMException('The operation was aborted due to timeout', 'TimeoutError')],
        ['un error de red', new TypeError('fetch failed')]
    ])('con %s rechaza diciendo que falló Brevo, con la causa original y sin la api-key', async (_case, failure) => {
        fetchMock.mockRejectedValue(failure);

        const error = await sendEmail(PARAMS).catch((rejection: unknown) => rejection);

        expect(error).toBeInstanceOf(Error);
        expect(error).toHaveProperty('message', expect.stringContaining('falló la llamada a Brevo'));
        expect(error).toHaveProperty('cause', failure);
        expect(inspect(error, { depth: Infinity })).not.toContain(MAIL_ENV.BREVO_API_KEY);
    });

    it('manda remitente, destinatario, asunto, HTML y replyTo en el body', async () => {
        await sendEmail(PARAMS);

        const { body } = sentRequest(fetchMock);
        expect(body).toEqual(
            expect.objectContaining({
                sender: { email: MAIL_ENV.MAIL_FROM_EMAIL, name: MAIL_ENV.MAIL_FROM_NAME },
                to: [expect.objectContaining({ email: 'ana@ateneo.test' })],
                subject: PARAMS.subject,
                htmlContent: PARAMS.htmlContent,
                replyTo: { email: MAIL_ENV.MAIL_REPLY_TO }
            })
        );
    });

    it('manda un destinatario por cada elemento de params.to', async () => {
        await sendEmail({
            ...PARAMS,
            to: [
                { email: 'ana@ateneo.test', name: 'Ana Pérez' },
                { email: 'bruno@ateneo.test', name: 'Bruno Gómez' }
            ]
        });

        expect(sentRequest(fetchMock).body).toHaveProperty('to', [
            expect.objectContaining({ email: 'ana@ateneo.test' }),
            expect.objectContaining({ email: 'bruno@ateneo.test' })
        ]);
    });

    it.each([400, 401, 500])('si Brevo responde %i rechaza con un error que incluye el status y no la api-key', async (status) => {
        fetchMock.mockImplementation(async () => brevoResponse(status, { code: 'unauthorized', message: 'Key not found' }));
        const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);

        const error = await sendEmail(PARAMS).catch((rejection: unknown) => rejection);

        expect(error).toBeInstanceOf(Error);
        expect(error).toHaveProperty('message', expect.stringContaining(String(status)));
        expect(inspect(error, { depth: Infinity })).not.toContain(MAIL_ENV.BREVO_API_KEY);
        expect(inspect(consoleError.mock.calls, { depth: Infinity })).not.toContain(MAIL_ENV.BREVO_API_KEY);
    });

    it('al loguear el rechazo muestra el status y el code de Brevo, no el resto del body', async () => {
        fetchMock.mockImplementation(async () =>
            brevoResponse(400, { code: 'invalid_parameter', message: 'to[0].email: ana@ateneo.test' })
        );
        const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);

        await sendEmail(PARAMS).catch(() => undefined);

        const logged = inspect(consoleError.mock.calls, { depth: Infinity });
        expect(logged).toContain('400');
        expect(logged).toContain('invalid_parameter');
        expect(logged).not.toContain('ana@ateneo.test');
    });

    it('vuelve a leer las variables en cada llamada', async () => {
        await sendEmail(PARAMS);
        process.env['BREVO_API_KEY'] = 'xkeysib-otra-clave';
        process.env['MAIL_FROM_EMAIL'] = 'otro-remitente@ateneo.test';

        await sendEmail(PARAMS);

        const secondRequest = sentRequest(fetchMock, 1);
        expect(secondRequest.headers.get('api-key')).toBe('xkeysib-otra-clave');
        expect(secondRequest.body).toHaveProperty('sender.email', 'otro-remitente@ateneo.test');
    });

    it.each([
        ['BREVO_API_KEY', undefined],
        ['BREVO_API_KEY', ''],
        ['MAIL_FROM_EMAIL', undefined],
        ['MAIL_FROM_EMAIL', '']
    ] as const)('con %s = %p rechaza nombrando la variable y no llama a fetch', async (name, value) => {
        if (value === undefined) {
            delete process.env[name];
        } else {
            process.env[name] = value;
        }

        await expect(sendEmail(PARAMS)).rejects.toThrow(name);
        expect(fetchMock).not.toHaveBeenCalled();
    });
});
