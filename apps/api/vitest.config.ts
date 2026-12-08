import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    globalSetup: "./test/setup.ts",
    include: ["test/**/*.test.ts"],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    env: {
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ??
        "postgresql://postgres:postgres@localhost:5433/mela_test",
      SESSION_SECRET: "test-secret-for-vitest-only-32ch",
      WEB_URL: "http://localhost:3000",
      NODE_ENV: "test",
    },
    fileParallelism: false,
  },
});
