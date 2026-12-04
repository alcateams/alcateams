import { defineConfig } from "vitest/config";

// Tests against a real PostgreSQL started by Testcontainers (requires Docker).
export default defineConfig({
  test: {
    include: ["src/**/*.integration.test.ts"],
    globalSetup: ["./src/testing/postgres.global-setup.ts"],
    // Every file uses the same database, and some clean it up wholesale: run them one by one.
    fileParallelism: false,
  },
});
