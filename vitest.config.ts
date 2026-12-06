import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: { include: ["**/*.test.ts"], exclude: ["node_modules/**", "e2e/**", "reference/**"], environment: "node" },
  resolve: { alias: { "@": path.resolve(__dirname, ".") } },
});
