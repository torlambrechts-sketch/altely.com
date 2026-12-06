import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __dirname = dirname(fileURLToPath(import.meta.url));
const compat = new FlatCompat({ baseDirectory: __dirname });

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    ignores: ["node_modules/**", ".next/**", "out/**", "build/**", "next-env.d.ts", "reference/**", "playwright-report/**", "test-results/**"],
  },
  {
    // Pages compose Betelos components only: no raw primitives, no direct database access.
    files: ["app/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [
          { group: ["@/components/ui/*", "@radix-ui/*"], message: "Use components/betelos, never raw primitives in app/." },
          { group: ["@/db/*", "drizzle-orm", "drizzle-orm/*", "@libsql/*"], message: "Pages read data through lib/db only." },
        ],
      }],
    },
  },
  {
    // No hard-coded colours outside the token file.
    files: ["app/**/*.{ts,tsx}", "components/**/*.{ts,tsx}", "lib/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": ["error", {
        selector: "Literal[value=/#[0-9a-fA-F]{3,8}\\b/]",
        message: "No hard-coded colours. Use tokens from app/tokens.css.",
      }],
    },
  },
];

export default eslintConfig;
