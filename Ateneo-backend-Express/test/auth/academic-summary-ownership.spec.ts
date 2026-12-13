import type * as EmailService from 'src/utils/email-service';
import { IDS, expectErrorResponse, loadApp, professorA, sendRequest, tokenFor } from '../support/fixtures';

// Solo la parte de Puppeteer que usa la generación del resumen académico
interface PdfPage {
    setJavaScriptEnabled(enabled: boolean): Promise<void>;
    setRequestInterception(enabled: boolean): Promise<void>;
    on(event: 'request', handler: () => void): void;
    setContent(html: string): Promise<void>;
    pdf(): Promise<Uint8Array>;
}

interface PdfBrowser {
    newPage(): Promise<PdfPage>;
    close(): Promise<void>;
}

const mockLaunch = jest.fn<Promise<PdfBrowser>, []>();
const mockSendEmail = jest.fn<Promise<void>, [EmailService.SendEmailParams]>();

jest.mock('puppeteer', () => ({ __esModule: true, default: { launch: mockLaunch } }));
jest.mock('src/utils/email-service', () => ({
    ...jest.requireActual<typeof EmailService>('src/utils/email-service'),
    sendEmail: mockSendEmail
}));

const PDF_BYTES = Uint8Array.from(Buffer.from('%PDF'));

const fakeBrowser: PdfBrowser = {
    newPage: async () => ({
        setJavaScriptEnabled: async () => undefined,
        setRequestInterception: async () => undefined,
        on: () => undefined,
        setContent: async () => undefined,
        pdf: async () => PDF_BYTES
    }),
    close: async () => undefined
};

describe('POST /subjects/:subjectId/generate-academic-summary-pdf', () => {
    // Puppeteer respondería bien: si el control de pertenencia no cortara antes, la request terminaría en 200
    beforeEach(() => mockLaunch.mockResolvedValue(fakeBrowser));

    it('con la materia de otro profesor responde 403 sin lanzar Puppeteer', async () => {
        const { app } = await loadApp();

        const response = await sendRequest(app, 'post', `/subjects/${IDS.subjectB}/generate-academic-summary-pdf`, {
            token: tokenFor(professorA),
            body: {}
        });

        expectErrorResponse(response, 403);
        expect(mockLaunch).not.toHaveBeenCalled();
    });

    it('con su propia materia genera el PDF con Puppeteer', async () => {
        const { app } = await loadApp();

        const response = await sendRequest(app, 'post', `/subjects/${IDS.subjectA}/generate-academic-summary-pdf`, {
            token: tokenFor(professorA),
            body: {}
        });

        expect(response.status).toBe(200);
        expect(response.body.pdfBase64).toBe(Buffer.from(PDF_BYTES).toString('base64'));
        expect(mockLaunch).toHaveBeenCalledTimes(1);
    });
});

describe('POST /subjects/:subjectId/send-academic-summary-email', () => {
    // Con el envío respondiendo bien, el único freno posible es el control de pertenencia
    beforeEach(() => mockSendEmail.mockResolvedValue(undefined));

    it('con la materia de otro profesor responde 403 sin enviar ningún email', async () => {
        const { app } = await loadApp();

        const response = await sendRequest(app, 'post', `/subjects/${IDS.subjectB}/send-academic-summary-email`, {
            token: tokenFor(professorA),
            body: { professor: true }
        });

        expectErrorResponse(response, 403);
        expect(mockSendEmail).not.toHaveBeenCalled();
    });

    it('con su propia materia envía el resumen a su email', async () => {
        const { app } = await loadApp();

        const response = await sendRequest(app, 'post', `/subjects/${IDS.subjectA}/send-academic-summary-email`, {
            token: tokenFor(professorA),
            body: { professor: true }
        });

        expect(response.status).toBe(200);
        expect(mockSendEmail).toHaveBeenCalledTimes(1);
        expect(mockSendEmail.mock.calls[0]?.[0].to).toContainEqual(expect.objectContaining({ email: professorA.email }));
    });
});
