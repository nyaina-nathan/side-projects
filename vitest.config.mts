import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["test/**/*.unit.ts"],
    coverage: {
      provider: "v8",
      include: [
        "services/**/*.ts",
        "validators/**/*.ts",
        "lib/errors.ts",
        "lib/tokens.ts",
        "app/api/**/route.ts",
        "proxy.ts",
      ],
      reporter: ["text", "html", "lcov"],
    },
  },
});
