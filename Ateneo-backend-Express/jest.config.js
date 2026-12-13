const { createDefaultPreset } = require('ts-jest');

// Sin isolatedModules, ts-jest arma un LanguageService con chequeo de tipos en cada worker: ~14 s de CPU por worker con el caché
// caliente y más de un minuto en frío. Esa CPU competía con los tests de los otros workers, que se acercaban al timeout de 5 s.
// Con isolatedModules solo transpila; los tipos los revisa `npm run test:types`.
/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
    ...createDefaultPreset({ tsconfig: '<rootDir>/test/tsconfig.jest.json' }),
    testEnvironment: 'node',
    roots: ['<rootDir>/test'],
    testMatch: ['**/*.spec.ts'],
    moduleNameMapper: {
        '^src/(.*)$': '<rootDir>/src/$1'
    },
    setupFiles: ['<rootDir>/test/setup-env.ts'],
    setupFilesAfterEnv: ['<rootDir>/test/setup-after-env.ts'],
    clearMocks: true,
    restoreMocks: true
};
