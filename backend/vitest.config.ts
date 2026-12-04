import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Integration tests need Docker: they run separately with `npm run test:integration`.
    exclude: [...configDefaults.exclude, "**/*.integration.test.ts"],
  },
});
