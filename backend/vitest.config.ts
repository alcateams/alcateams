import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Integration tests need Docker: they run separately with `pnpm test:integration`.
    exclude: [...configDefaults.exclude, "**/*.integration.test.ts"],
  },
});
