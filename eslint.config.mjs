import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __dirname = dirname(fileURLToPath(import.meta.url));
const compat = new FlatCompat({ baseDirectory: __dirname });

/**
 * Design-system guard: class strings may only use the scales in app/tokens.css + app/globals.css.
 * Each entry: [pattern, message]. Checked in every string and template literal.
 */
const DESIGN_RULES = [
  [/[\w-]+-\[[^\]]*\d(?:px|rem|em)\b[^\]]*\]/, "One-off size. Use the type / spacing scale or a --size-* token (e.g. w-(--size-drawer))."],
  [/[\w-]+-\[var\(--/, "Use the semantic utility (bg-accent, text-danger-fg, …) instead of an arbitrary var()."],
  [/(?:^|[\s:"'`])-?(?:p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|gap-x|gap-y|space-x|space-y)-(?:1|2|3)\.5(?![\w.])/, "Off the 4 px grid. Use whole spacing steps (1, 2, 3, 4, 6, 8, 12)."],
  [/(?:^|[\s:"'`])rounded(?:-(?:none|xs|sm|md|lg|xl|2xl|3xl))?(?=[\s"'`]|$)/, "Radius: use rounded-control, rounded-box, rounded-panel or rounded-full."],
  [/(?:^|[\s:"'`])shadow-(?:xs|sm|md|lg|xl|2xl)(?=[\s"'`]|$)/, "Elevation: use shadow-box or shadow-pop."],
  [/(?:^|[\s:"'`])text-(?:3xl|4xl|5xl|6xl|7xl|8xl|9xl)(?=[\s"'`]|$)/, "Type: use text-xs, sm, base, lg, xl or 2xl."],
  [/(?:^|[\s:"'`])(?:bg|text|border|ring|fill|stroke|from|to|divide|outline)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|black)(?:-\d{2,3})?(?=[\s"'`/]|$)/, "Raw palette colour. Use a semantic colour (accent, fg, line, danger, …)."],
];
const designPlugin = {
  rules: {
    tokens: {
      meta: { type: "problem", schema: [] },
      create(context) {
        const check = (node, text) => {
          for (const [re, message] of DESIGN_RULES) if (re.test(text)) { context.report({ node, message }); return; }
        };
        return {
          Literal(node) { if (typeof node.value === "string") check(node, node.value); },
          TemplateElement(node) { check(node, node.value.raw); },
        };
      },
    },
  },
};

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
          { group: ["@/components/betelos/*", "!@/components/betelos/index"], message: "Pages import templates and components from \"@/components/betelos\" only." },
        ],
      }],
    },
  },
  {
    // Only the design-system scales (tokens, type, spacing, radius, elevation, semantic colours).
    files: ["app/**/*.{ts,tsx}", "components/**/*.{ts,tsx}"],
    plugins: { design: designPlugin },
    rules: { "design/tokens": "error" },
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
