import { GenerateAcademicSummaryController } from './generate-academic-summary-controller';
import { getLogoBase64, generateAcademicSummaryHTML } from 'src/utils/generate-academic-summary-pdf-html';
import { escapeHtml } from 'src/utils/escape-html';

export interface GenerateAcademicSummaryPDFParams {
    subjectId: string;
    studentIds?: string[];
}

export const GenerateAcademicSummaryPDFController = async (params: GenerateAcademicSummaryPDFParams) => {
    const { subjectId, studentIds } = params;
    const { subject, students } = await GenerateAcademicSummaryController({ subjectId, studentIds });
    const puppeteer = await import('puppeteer');
    const htmlContent = generateAcademicSummaryHTML({ subject, students });
    const logoBase64 = getLogoBase64();
    const browser = await puppeteer.default.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    let pdfBuffer: Uint8Array;
    try {
        const page = await browser.newPage();
        // El HTML se arma con datos cargados por usuarios: sin JavaScript y sin red, solo recursos embebidos (el logo en base64)
        await page.setJavaScriptEnabled(false);
        await page.setRequestInterception(true);
        page.on('request', (request) => {
            const url = request.url();
            void (url.startsWith('data:') || url.startsWith('about:') ? request.continue() : request.abort());
        });
        await page.setContent(htmlContent, { waitUntil: 'load' });
        pdfBuffer = await page.pdf({
            format: 'A4',
            printBackground: true,
            displayHeaderFooter: true,
            headerTemplate: `
            <div style="width: 100%; font-size: 12px; padding: 10px 40px; box-sizing: border-box; display: flex; justify-content: space-between; align-items: stretch; border-bottom: 1px solid #ccc;">
                <div style='flex: 1; display: flex; flex-direction: column; justify-content: flex-start;'>
                    <div><strong>Materia:</strong> ${escapeHtml(subject.name)}</div>
                    <div><strong>Profesor:</strong> ${escapeHtml(subject.professor.firstName)} ${escapeHtml(subject.professor.lastName)}</div>
                </div>
                <div style='flex: 1; display: flex; flex-direction: column; justify-content: flex-start;'>
                    <div><strong>Año:</strong> ${escapeHtml(subject.academicYear)}</div>
                    <div><strong>Institución:</strong> ${escapeHtml(subject.institution)}</div>
                </div>
                <div style='flex: 1; display: flex; flex-direction: column; justify-content: center; align-items: flex-start;'>
                    <div><strong>Certificación final:</strong> ${escapeHtml(subject.degree)}</div>
                </div>
            </div>
        `,
            footerTemplate: `
            <div style="width: 100%; font-size: 10px; padding: 10px 40px; display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #ccc; box-sizing: border-box;">
                <div style="flex: 1; display: flex; align-items: center;">
                    ${logoBase64 ? `<img src='${logoBase64}' style='height: 50px; width: auto;' />` : ''}
                </div>
                <div style="flex: 1; text-align: center; color: #666;">
                    Página <span class="pageNumber"></span> de <span class="totalPages"></span>
                </div>
                <div style="flex: 1; text-align: right; color: #444;">
                    Generado el ${new Date().toLocaleDateString('es-AR')}
                </div>
            </div>
        `,
            margin: {
                top: '80px',
                right: '40px',
                bottom: '80px',
                left: '40px'
            }
        });
    } finally {
        await browser.close();
    }
    const fecha = new Date();
    const dia = fecha.getDate();
    const mes = fecha.getMonth() + 1;
    const anio = fecha.getFullYear();
    const fechaStr = `${dia}_${mes}_${anio}`;
    const nombreMateria = subject.name.replace(/\s+/g, '-');
    const nombreArchivo = `Reporte-de-${nombreMateria}-${fechaStr}.pdf`;
    const pdfBase64 = Buffer.from(pdfBuffer).toString('base64');
    return {
        filename: nombreArchivo,
        pdfBase64
    };
};
