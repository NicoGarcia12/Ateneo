import { IDS, expectErrorResponse, loadApp, professorA, sendRequest, tokenFor } from '../support/fixtures';

// gradeB es de subjectB (de professorB): no se puede usar como nota base de una nota de subjectA
const FOREIGN_BASE_GRADES = [{ gradeId: IDS.gradeB, weight: 50 }];

describe('Notas base de otra materia', () => {
    it('POST /grades/add con una nota base de otra materia responde 400 y no crea la nota ni el enlace', async () => {
        const { app, db } = await loadApp();

        const response = await sendRequest(app, 'post', '/grades/add', {
            token: tokenFor(professorA),
            body: { name: 'Promedio', type: 'Average', date: '2026-06-01', subjectId: IDS.subjectA, baseGrades: FOREIGN_BASE_GRADES }
        });

        expectErrorResponse(response, 400);
        expect(db.tables.grade).toHaveLength(2);
        expect(db.tables.gradeRelationship).toEqual([]);
    });

    it('PUT /grades/:id con una nota base de otra materia responde 400 y no crea el enlace', async () => {
        const { app, db } = await loadApp();

        const response = await sendRequest(app, 'put', `/grades/${IDS.gradeA}`, {
            token: tokenFor(professorA),
            body: { baseGrades: FOREIGN_BASE_GRADES }
        });

        expectErrorResponse(response, 400);
        expect(db.tables.gradeRelationship).toEqual([]);
    });
});
