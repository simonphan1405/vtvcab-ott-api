export default {
  roots: ['<rootDir>/build/jest/test/jest'],
  testMatch: ['**/*.test.js'],
  testEnvironment: 'node',
  // Nạp Nest ESM trước khi thư viện throttler CommonJS gọi require().
  setupFilesAfterEnv: ['@nestjs/common', '@nestjs/core'],
  transform: {},
  restoreMocks: true,
};
