/** @type {import('jest').Config} */
const sharedConfig = {
  preset: "ts-jest",
  testEnvironment: "node",
  moduleNameMapper: {
    "^@config/(.*)$": "<rootDir>/src/config/$1",
    "^@core/(.*)$": "<rootDir>/src/core/$1",
    "^@modules/(.*)$": "<rootDir>/src/modules/$1",
    "^@shared/(.*)$": "<rootDir>/src/shared/$1",
    "^@generated/(.*)$": "<rootDir>/src/generated/prisma/$1",
  },
  resetMocks: true,
  restoreMocks: true,
};

/** @type {import('jest').Config} */
export default {
  projects: [
    {
      ...sharedConfig,
      displayName: "unit",
      roots: ["<rootDir>/src", "<rootDir>/tests/unit"],
    },
    {
      ...sharedConfig,
      displayName: "integration",
      roots: ["<rootDir>/src", "<rootDir>/tests/integration"],
      setupFiles: ["<rootDir>/tests/integration/setup-env.ts"],
      testTimeout: 30000,
    },
  ],
  collectCoverageFrom: [
    "src/**/*.ts",
    "!src/generated/**",
    "!src/**/*.d.ts",
    "!src/server.ts",
  ],
  coverageThreshold: {
    global: {
      statements: 80,
      branches: 80,
      functions: 80,
      lines: 80,
    },
  },
};
