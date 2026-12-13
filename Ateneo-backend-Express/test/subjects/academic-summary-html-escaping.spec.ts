import { generateAcademicSummaryHTML } from 'src/utils/generate-academic-summary-pdf-html';
import { generateEmailHTML } from 'src/utils/generate-academic-summary-email-html';

// Nombres y materias los cargan los usuarios: si llegaran crudos al HTML, Puppeteer o el cliente de mail los interpretarían como markup
const SCRIPT_NAME = '<script>alert("x")</script>';
const IMG_NAME = "<img src=x onerror='alert(1)'>";

const summary = {
    subject: { name: 'Mate & <b>Física</b>', professor: { firstName: 'Ana', lastName: 'Pérez' } },
    students: [
        {
            firstName: SCRIPT_NAME,
            lastName: IMG_NAME,
            dni: BigInt(30000001),
            attendancePercentage: 100,
            grades: [{ name: '<i>Parcial</i>', value: 8, date: new Date('2026-04-01T00:00:00.000Z') }]
        }
    ]
};

describe.each([
    ['del PDF', () => generateAcademicSummaryHTML(summary)],
    ['del mail', () => generateEmailHTML(summary)]
])('HTML del resumen académico %s', (_description, generateHtml) => {
    it('escapa los nombres del alumno, de la materia y de la nota en vez de insertarlos como etiquetas', () => {
        const html = generateHtml();

        expect(html).not.toContain('<script>');
        expect(html).not.toContain('<img');
        expect(html).not.toContain('<b>');
        expect(html).not.toContain('<i>');
        expect(html).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
        expect(html).toContain('&lt;img src=x onerror=&#39;alert(1)&#39;&gt;');
        expect(html).toContain('Mate &amp; &lt;b&gt;Física&lt;/b&gt;');
        expect(html).toContain('&lt;i&gt;Parcial&lt;/i&gt;');
    });
});
