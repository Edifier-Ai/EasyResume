import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    include: ["src/**/*.vitest.ts", "src/**/*.vitest.tsx"],
    environment: "node",
    restoreMocks: true,
  },
});
