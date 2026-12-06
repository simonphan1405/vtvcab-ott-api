import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // Các bộ kiểm thử dùng cơ sở dữ liệu riêng, tránh đụng cache của ứng dụng cục bộ.
    env: { REDIS_URL: '' },
  },
});
