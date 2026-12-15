import { setTimeout as delay } from 'node:timers/promises';

// Prisma en memoria para los tests: interpreta where/select/include como Prisma para que la implementación
// pueda consultar la base de la forma que quiera sin que el test dependa de qué helper usa.
// Imita a PostgreSQL (Neon): los strings se comparan distinguiendo mayúsculas.

export type ModelName = 'professor' | 'subject' | 'student' | 'class' | 'absence' | 'grade' | 'studentGrade' | 'gradeRelationship';

export type Row = Record<string, unknown>;

type Args = Record<string, unknown>;

interface OneRelation {
    kind: 'one';
    model: ModelName;
    foreignKey: string;
    references: string;
}

interface ManyRelation {
    kind: 'many';
    model: ModelName;
    foreignKey: string;
}

interface ManyToManyRelation {
    kind: 'manyToMany';
    model: ModelName;
    selfSide: 'subjectId' | 'studentId';
}

type Relation = OneRelation | ManyRelation | ManyToManyRelation;

interface SubjectStudentLink {
    subjectId: string;
    studentId: string;
}

const RELATIONS: Record<ModelName, Record<string, Relation>> = {
    professor: {
        subjects: { kind: 'many', model: 'subject', foreignKey: 'professorId' }
    },
    subject: {
        professor: { kind: 'one', model: 'professor', foreignKey: 'professorId', references: 'id' },
        classes: { kind: 'many', model: 'class', foreignKey: 'subjectId' },
        grades: { kind: 'many', model: 'grade', foreignKey: 'subjectId' },
        students: { kind: 'manyToMany', model: 'student', selfSide: 'subjectId' }
    },
    student: {
        subjects: { kind: 'manyToMany', model: 'subject', selfSide: 'studentId' },
        absences: { kind: 'many', model: 'absence', foreignKey: 'studentId' },
        studentGrades: { kind: 'many', model: 'studentGrade', foreignKey: 'studentId' }
    },
    class: {
        subject: { kind: 'one', model: 'subject', foreignKey: 'subjectId', references: 'id' },
        absences: { kind: 'many', model: 'absence', foreignKey: 'classId' }
    },
    absence: {
        class: { kind: 'one', model: 'class', foreignKey: 'classId', references: 'id' },
        student: { kind: 'one', model: 'student', foreignKey: 'studentId', references: 'id' }
    },
    grade: {
        subject: { kind: 'one', model: 'subject', foreignKey: 'subjectId', references: 'id' },
        studentGrades: { kind: 'many', model: 'studentGrade', foreignKey: 'gradeId' },
        derivedGradeRel: { kind: 'many', model: 'gradeRelationship', foreignKey: 'derivedGradeId' },
        baseGradeRel: { kind: 'many', model: 'gradeRelationship', foreignKey: 'baseGradeId' }
    },
    studentGrade: {
        grade: { kind: 'one', model: 'grade', foreignKey: 'gradeId', references: 'id' },
        student: { kind: 'one', model: 'student', foreignKey: 'studentId', references: 'id' }
    },
    gradeRelationship: {
        derivedGrade: { kind: 'one', model: 'grade', foreignKey: 'derivedGradeId', references: 'id' },
        baseGrade: { kind: 'one', model: 'grade', foreignKey: 'baseGradeId', references: 'id' }
    }
};

// Lo que Prisma devuelve para columnas con default o nullables que un create no envía; role y passwordChangedAt son de #60,
// resetPasswordCodeFailedAttempts de #69, emailVerifiedAt y emailVerification* de #55
const DEFAULTS: Partial<Record<ModelName, Row>> = {
    professor: {
        role: 'PROFESSOR',
        resetPasswordCode: null,
        resetPasswordCodeCreatedAt: null,
        resetPasswordCodeFailedAttempts: 0,
        passwordChangedAt: null,
        emailVerifiedAt: null,
        emailVerificationTokenHash: null,
        emailVerificationExpiresAt: null,
        emailVerificationSentAt: null
    }
};

const MODEL_NAMES = Object.keys(RELATIONS) as ModelName[];

const isPlainObject = (value: unknown): value is Args =>
    typeof value === 'object' && value !== null && !(value instanceof Date) && !Array.isArray(value);

const toArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : [value]);

// Como PostgreSQL: igualdad, orden y LIKE de strings distinguen mayúsculas; Prisma solo las ignora con mode: 'insensitive'.
// El orden de strings es por code point, como la colación "C".
const comparable = (value: unknown, insensitive = false): unknown => {
    if (value instanceof Date) return value.getTime();
    if (typeof value === 'bigint') return value.toString();
    if (typeof value === 'string' && insensitive) return value.toLowerCase();
    return value;
};

const scalarEquals = (left: unknown, right: unknown, insensitive = false): boolean => {
    if (typeof left === 'bigint' || typeof right === 'bigint') {
        return left !== null && left !== undefined && right !== null && right !== undefined && String(left) === String(right);
    }
    return comparable(left, insensitive) === comparable(right, insensitive);
};

const compare = (left: unknown, right: unknown, insensitive = false): number => {
    const a = comparable(left, insensitive);
    const b = comparable(right, insensitive);
    if (a === b) return 0;
    if (a === null || a === undefined) return -1;
    if (b === null || b === undefined) return 1;
    return (a as number | string) < (b as number | string) ? -1 : 1;
};

const SCALAR_OPERATORS: Record<string, true> = {
    equals: true,
    in: true,
    notIn: true,
    not: true,
    lt: true,
    lte: true,
    gt: true,
    gte: true,
    contains: true,
    startsWith: true,
    endsWith: true,
    mode: true
};

const fold = (text: string, insensitive: boolean): string => (insensitive ? text.toLowerCase() : text);

// Operaciones atómicas de Prisma sobre columnas numéricas ({ increment: 1 }...); como en SQL, sobre NULL dan NULL
const NUMBER_OPERATIONS: Record<string, (current: number, operand: number) => number> = {
    increment: (current, operand) => current + operand,
    decrement: (current, operand) => current - operand,
    multiply: (current, operand) => current * operand,
    divide: (current, operand) => current / operand
};

const writtenScalar = (current: unknown, value: unknown): unknown => {
    if (!isPlainObject(value)) return value;
    if ('set' in value) return value['set'];
    const [operation, operand] = Object.entries(value)[0] ?? [];
    const apply = operation === undefined ? undefined : NUMBER_OPERATIONS[operation];
    if (!apply || typeof operand !== 'number') return value;
    return typeof current === 'number' ? apply(current, operand) : current;
};

// mode: 'insensitive' también alcanza a los operadores anidados en not
const matchesScalar = (value: unknown, condition: unknown, inheritedInsensitive = false): boolean => {
    if (!isPlainObject(condition) || !Object.keys(condition).every((key) => SCALAR_OPERATORS[key])) {
        return scalarEquals(value, condition, inheritedInsensitive);
    }

    const insensitive = inheritedInsensitive || condition['mode'] === 'insensitive';
    return Object.entries(condition).every(([operator, operand]) => {
        if (operand === undefined) return true;
        switch (operator) {
            case 'equals':
                return scalarEquals(value, operand, insensitive);
            case 'in':
                return toArray(operand).some((item) => scalarEquals(value, item, insensitive));
            case 'notIn':
                return !toArray(operand).some((item) => scalarEquals(value, item, insensitive));
            case 'not':
                return !matchesScalar(value, operand, insensitive);
            case 'lt':
                return compare(value, operand, insensitive) < 0;
            case 'lte':
                return compare(value, operand, insensitive) <= 0;
            case 'gt':
                return compare(value, operand, insensitive) > 0;
            case 'gte':
                return compare(value, operand, insensitive) >= 0;
            case 'contains':
                return typeof value === 'string' && fold(value, insensitive).includes(fold(String(operand), insensitive));
            case 'startsWith':
                return typeof value === 'string' && fold(value, insensitive).startsWith(fold(String(operand), insensitive));
            case 'endsWith':
                return typeof value === 'string' && fold(value, insensitive).endsWith(fold(String(operand), insensitive));
            default:
                return true;
        }
    });
};

export const notFoundError = (operation: string): Error =>
    Object.assign(
        new Error(`An operation failed because it depends on one or more records that were required but not found (${operation})`),
        {
            code: 'P2025'
        }
    );

export class FakeDb {
    readonly tables: Record<ModelName, Row[]> = this.emptyTables();
    subjectStudents: SubjectStudentLink[] = [];
    // Cada operación que la app pidió al cliente ("professor.findUnique", "$transaction"...); insert/patch de los tests no cuentan
    readonly calls: string[] = [];
    // En 0 cada operación resuelve en microtareas y un pedido HTTP corre entero antes que el siguiente. Con > 0 los pedidos
    // simultáneos se intercalan como contra PostgreSQL (#69): cada operación sigue siendo atómica, where y data se aplican juntos
    operationLatencyMs = 0;

    reset(): void {
        for (const model of MODEL_NAMES) this.tables[model] = [];
        this.subjectStudents = [];
        this.calls.length = 0;
        this.operationLatencyMs = 0;
    }

    insert(model: ModelName, row: Row): Row {
        const stored = { ...DEFAULTS[model], ...row };
        this.tables[model].push(stored);
        return stored;
    }

    link(subjectId: string, studentId: string): void {
        if (!this.subjectStudents.some((link) => link.subjectId === subjectId && link.studentId === studentId)) {
            this.subjectStudents.push({ subjectId, studentId });
        }
    }

    findById(model: ModelName, id: string): Row | undefined {
        return this.tables[model].find((row) => row['id'] === id);
    }

    patch(model: ModelName, id: string, fields: Row): void {
        const row = this.findById(model, id);
        if (!row) throw new Error(`FakePrisma: no existe ${model} ${id}`);
        Object.assign(row, fields);
    }

    studentIdsOf(subjectId: string): string[] {
        return this.subjectStudents.filter((link) => link.subjectId === subjectId).map((link) => link.studentId);
    }

    related(model: ModelName, row: Row, relationName: string): Row[] {
        const relation = RELATIONS[model][relationName];
        if (!relation) throw new Error(`FakePrisma: relación desconocida ${model}.${relationName}`);

        switch (relation.kind) {
            case 'one':
                return this.tables[relation.model].filter((target) => scalarEquals(target[relation.references], row[relation.foreignKey]));
            case 'many':
                return this.tables[relation.model].filter((target) => scalarEquals(target[relation.foreignKey], row['id']));
            case 'manyToMany': {
                const otherSide = relation.selfSide === 'subjectId' ? 'studentId' : 'subjectId';
                const ids = this.subjectStudents.filter((link) => link[relation.selfSide] === row['id']).map((link) => link[otherSide]);
                return this.tables[relation.model].filter((target) => ids.includes(target['id'] as string));
            }
        }
    }

    matches(model: ModelName, row: Row, where: unknown): boolean {
        if (where === undefined || where === null) return true;
        if (!isPlainObject(where)) throw new Error(`FakePrisma: where inválido en ${model}`);

        return Object.entries(where).every(([key, condition]) => {
            if (condition === undefined) return true;
            if (key === 'AND') return toArray(condition).every((sub) => this.matches(model, row, sub));
            if (key === 'OR') return toArray(condition).some((sub) => this.matches(model, row, sub));
            if (key === 'NOT') return !toArray(condition).some((sub) => this.matches(model, row, sub));

            const relation = RELATIONS[model][key];
            if (!relation) return matchesScalar(row[key], condition);

            const targets = this.related(model, row, key);
            if (relation.kind === 'one') {
                const target = targets[0];
                if (condition === null) return target === undefined;
                if (isPlainObject(condition) && ('is' in condition || 'isNot' in condition)) {
                    const positive = 'is' in condition;
                    const nested = positive ? condition['is'] : condition['isNot'];
                    const result =
                        nested === null ? target === undefined : target !== undefined && this.matches(relation.model, target, nested);
                    return positive ? result : !result;
                }
                return target !== undefined && this.matches(relation.model, target, condition);
            }

            if (!isPlainObject(condition)) throw new Error(`FakePrisma: filtro de relación inválido ${model}.${key}`);
            if ('some' in condition) return targets.some((target) => this.matches(relation.model, target, condition['some']));
            if ('every' in condition) return targets.every((target) => this.matches(relation.model, target, condition['every']));
            if ('none' in condition) return !targets.some((target) => this.matches(relation.model, target, condition['none']));
            throw new Error(`FakePrisma: filtro de relación inválido ${model}.${key}`);
        });
    }

    query(model: ModelName, args: Args = {}): Row[] {
        let rows = this.tables[model].filter((row) => this.matches(model, row, args['where']));
        rows = this.sort(rows, args['orderBy']);
        const skip = typeof args['skip'] === 'number' ? args['skip'] : 0;
        const take = typeof args['take'] === 'number' ? args['take'] : undefined;
        return rows.slice(skip, take === undefined ? undefined : skip + take);
    }

    project(model: ModelName, row: Row, args: Args = {}): Row {
        const select = args['select'];
        const include = args['include'];
        const output: Row = {};

        if (isPlainObject(select)) {
            for (const [key, value] of Object.entries(select)) {
                if (!value) continue;
                if (RELATIONS[model][key]) output[key] = this.projectRelation(model, row, key, value);
                else output[key] = row[key];
            }
            return output;
        }

        Object.assign(output, row);
        if (isPlainObject(include)) {
            for (const [key, value] of Object.entries(include)) {
                if (value) output[key] = this.projectRelation(model, row, key, value);
            }
        }
        return output;
    }

    private projectRelation(model: ModelName, row: Row, key: string, value: unknown): Row | Row[] | null {
        const relation = RELATIONS[model][key];
        const nestedArgs = isPlainObject(value) ? value : {};
        const targets = this.related(model, row, key);

        if (relation.kind === 'one') {
            const target = targets[0];
            return target ? this.project(relation.model, target, nestedArgs) : null;
        }

        const filtered = this.sort(
            targets.filter((target) => this.matches(relation.model, target, nestedArgs['where'])),
            nestedArgs['orderBy']
        );
        return filtered.map((target) => this.project(relation.model, target, nestedArgs));
    }

    private sort(rows: Row[], orderBy: unknown): Row[] {
        if (orderBy === undefined) return rows;
        const criteria = toArray(orderBy).flatMap((entry) => (isPlainObject(entry) ? Object.entries(entry) : []));
        return [...rows].sort((a, b) => {
            for (const [field, direction] of criteria) {
                const result = compare(a[field], b[field]);
                if (result !== 0) return direction === 'desc' ? -result : result;
            }
            return 0;
        });
    }

    applyWrite(model: ModelName, row: Row, data: Args): void {
        for (const [key, value] of Object.entries(data)) {
            if (value === undefined) continue;
            const relation = RELATIONS[model][key];

            if (!relation) {
                row[key] = writtenScalar(row[key], value);
                continue;
            }
            if (!isPlainObject(value)) throw new Error(`FakePrisma: escritura de relación inválida ${model}.${key}`);

            if (relation.kind === 'one') {
                const connect = value['connect'];
                if (isPlainObject(connect)) row[relation.foreignKey] = connect[relation.references];
                if (value['disconnect']) row[relation.foreignKey] = null;
                continue;
            }

            if (relation.kind === 'many') {
                const nestedCreate = value['create'];
                if (nestedCreate !== undefined) {
                    for (const child of toArray(nestedCreate)) {
                        if (isPlainObject(child)) this.insert(relation.model, { ...child, [relation.foreignKey]: row['id'] });
                    }
                }
                continue;
            }

            const ownId = row['id'] as string;
            const pair = (otherId: string): SubjectStudentLink =>
                relation.selfSide === 'subjectId' ? { subjectId: ownId, studentId: otherId } : { subjectId: otherId, studentId: ownId };

            for (const target of toArray(value['connect'] ?? [])) {
                if (isPlainObject(target)) {
                    const link = pair(target['id'] as string);
                    this.link(link.subjectId, link.studentId);
                }
            }
            for (const target of toArray(value['disconnect'] ?? [])) {
                if (isPlainObject(target)) {
                    const link = pair(target['id'] as string);
                    this.subjectStudents = this.subjectStudents.filter(
                        (existing) => !(existing.subjectId === link.subjectId && existing.studentId === link.studentId)
                    );
                }
            }
        }
    }

    remove(model: ModelName, rows: Row[]): void {
        this.tables[model] = this.tables[model].filter((row) => !rows.includes(row));
        const ids = rows.map((row) => row['id']);
        if (model === 'subject') this.subjectStudents = this.subjectStudents.filter((link) => !ids.includes(link.subjectId));
        if (model === 'student') this.subjectStudents = this.subjectStudents.filter((link) => !ids.includes(link.studentId));
    }

    private emptyTables(): Record<ModelName, Row[]> {
        return {
            professor: [],
            subject: [],
            student: [],
            class: [],
            absence: [],
            grade: [],
            studentGrade: [],
            gradeRelationship: []
        };
    }
}

export interface BatchResult {
    count: number;
}

export interface FakeDelegate {
    findUnique(args?: Args): Promise<Row | null>;
    findFirst(args?: Args): Promise<Row | null>;
    findUniqueOrThrow(args: Args): Promise<Row>;
    findFirstOrThrow(args?: Args): Promise<Row>;
    findMany(args?: Args): Promise<Row[]>;
    count(args?: Args): Promise<number>;
    create(args: Args): Promise<Row>;
    createMany(args: Args): Promise<BatchResult>;
    update(args: Args): Promise<Row>;
    updateMany(args?: Args): Promise<BatchResult>;
    upsert(args: Args): Promise<Row>;
    delete(args: Args): Promise<Row>;
    deleteMany(args?: Args): Promise<BatchResult>;
}

const createDelegate = (db: FakeDb, model: ModelName): FakeDelegate => {
    const recorded =
        <A extends unknown[], R>(operation: string, run: (...args: A) => Promise<R>) =>
        async (...args: A): Promise<R> => {
            db.calls.push(`${model}.${operation}`);
            if (db.operationLatencyMs > 0) await delay(db.operationLatencyMs);
            return run(...args);
        };
    const findFirst = async (args: Args = {}): Promise<Row | null> => {
        const row = db.query(model, args)[0];
        return row ? db.project(model, row, args) : null;
    };
    const findOrFail = (args: Args, operation: string): Row => {
        const row = db.query(model, args)[0];
        if (!row) throw notFoundError(`${model}.${operation}`);
        return row;
    };

    return {
        findUnique: recorded('findUnique', findFirst),
        findFirst: recorded('findFirst', findFirst),
        findUniqueOrThrow: recorded('findUniqueOrThrow', async (args: Args) =>
            db.project(model, findOrFail(args, 'findUniqueOrThrow'), args)
        ),
        findFirstOrThrow: recorded('findFirstOrThrow', async (args: Args = {}) =>
            db.project(model, findOrFail(args, 'findFirstOrThrow'), args)
        ),
        findMany: recorded('findMany', async (args: Args = {}) => db.query(model, args).map((row) => db.project(model, row, args))),
        count: recorded('count', async (args: Args = {}) => db.query(model, { where: args['where'] }).length),
        create: recorded('create', async (args: Args) => {
            const row = db.insert(model, {});
            db.applyWrite(model, row, (args['data'] as Args) ?? {});
            return db.project(model, row, args);
        }),
        createMany: recorded('createMany', async (args: Args) => {
            const items = toArray(args['data']);
            for (const item of items) db.insert(model, item as Row);
            return { count: items.length };
        }),
        update: recorded('update', async (args: Args) => {
            const row = findOrFail({ where: args['where'] }, 'update');
            db.applyWrite(model, row, (args['data'] as Args) ?? {});
            return db.project(model, row, args);
        }),
        updateMany: recorded('updateMany', async (args: Args = {}) => {
            const rows = db.query(model, { where: args['where'] });
            for (const row of rows) db.applyWrite(model, row, (args['data'] as Args) ?? {});
            return { count: rows.length };
        }),
        upsert: recorded('upsert', async (args: Args) => {
            const existing = db.query(model, { where: args['where'] })[0];
            const row = existing ?? db.insert(model, {});
            db.applyWrite(model, row, ((existing ? args['update'] : args['create']) as Args) ?? {});
            return db.project(model, row, args);
        }),
        delete: recorded('delete', async (args: Args) => {
            const row = findOrFail({ where: args['where'] }, 'delete');
            const projected = db.project(model, row, args);
            db.remove(model, [row]);
            return projected;
        }),
        deleteMany: recorded('deleteMany', async (args: Args = {}) => {
            const rows = db.query(model, { where: args['where'] });
            db.remove(model, rows);
            return { count: rows.length };
        })
    };
};

export type FakePrismaClient = Record<ModelName, FakeDelegate> & {
    $transaction: <T>(input: ((client: FakePrismaClient) => Promise<T>) | Array<Promise<unknown>>) => Promise<T | unknown[]>;
    $connect: () => Promise<void>;
    $disconnect: () => Promise<void>;
};

const createClient = (db: FakeDb): FakePrismaClient => {
    const delegates = Object.fromEntries(MODEL_NAMES.map((model) => [model, createDelegate(db, model)])) as Record<ModelName, FakeDelegate>;
    const client: FakePrismaClient = {
        ...delegates,
        $transaction: async (input) => {
            db.calls.push('$transaction');
            return typeof input === 'function' ? input(client) : Promise.all(input);
        },
        $connect: async () => {
            db.calls.push('$connect');
        },
        $disconnect: async () => {
            db.calls.push('$disconnect');
        }
    };
    return client;
};

export const fakeDb = new FakeDb();
export const prisma = createClient(fakeDb);
