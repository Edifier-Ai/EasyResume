import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    include: ["src/**/*.vitest.ts", "src/**/*.vitest.tsx"],
    exclude: [...configDefaults.exclude, "**/._*"],
    environment: "node",
    restoreMocks: true,
  },
});
