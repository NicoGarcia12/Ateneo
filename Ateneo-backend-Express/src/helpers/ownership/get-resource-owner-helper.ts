import { prisma } from 'src/config/prisma';

export const GetSubjectOwnerIdHelper = async (subjectId: string): Promise<string | null> => {
    const subject = await prisma.subject.findUnique({
        where: { id: subjectId },
        select: { professorId: true }
    });
    return subject?.professorId ?? null;
};

export const GetClassOwnerIdHelper = async (classId: string): Promise<string | null> => {
    const classData = await prisma.class.findUnique({
        where: { id: classId },
        select: { subject: { select: { professorId: true } } }
    });
    return classData?.subject.professorId ?? null;
};

export const GetGradeOwnerIdHelper = async (gradeId: string): Promise<string | null> => {
    const grade = await prisma.grade.findUnique({
        where: { id: gradeId },
        select: { subject: { select: { professorId: true } } }
    });
    return grade?.subject.professorId ?? null;
};

export const GetStudentOwnerIdsHelper = async (studentId: string): Promise<string[] | null> => {
    const student = await prisma.student.findUnique({
        where: { id: studentId },
        select: { subjects: { select: { professorId: true } } }
    });
    return student ? student.subjects.map((subject) => subject.professorId) : null;
};
