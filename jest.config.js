module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'jsdom',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.ts', '**/?(*.)+(spec|test).ts'],
  moduleFileExtensions: ['ts', 'js', 'json'],
  moduleNameMapper: {
    '^@types/(.*)$': '<rootDir>/src/types/$1',
    '^@utils/(.*)$': '<rootDir>/src/utils/$1',
    '^@core/(.*)$': '<rootDir>/src/core/$1',
    '^@camera/(.*)$': '<rootDir>/src/camera/$1',
    '^@liveness/(.*)$': '<rootDir>/src/liveness/$1',
    '^@antiSpoof/(.*)$': '<rootDir>/src/antiSpoof/$1',
    '^@upload/(.*)$': '<rootDir>/src/upload/$1',
    '^@ui/(.*)$': '<rootDir>/src/ui/$1',
    '^@security/(.*)$': '<rootDir>/src/security/$1',
    '^@capture/(.*)$': '<rootDir>/src/capture/$1',
    '^@intelligence/(.*)$': '<rootDir>/src/intelligence/$1',
  },
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.d.ts',
    '!src/types/**',
    '!src/**/__tests__/**',
  ],
  coverageThreshold: {
    global: {
      branches: 60,
      functions: 60,
      lines: 60,
      statements: 60,
    },
  },
  transform: {
    '^.+\\.ts$': 'ts-jest',
  },
};
