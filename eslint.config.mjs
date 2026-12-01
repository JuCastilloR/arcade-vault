import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import css from "@eslint/css";
import { tailwind4 } from "tailwind-csstree";
import prettier from "eslint-config-prettier/flat";

const jsFiles = ["**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"];

// Limita las reglas de Next/TS a archivos JS/TS (no deben aplicarse al CSS).
// Las entradas que solo tienen `ignores` son globales y se dejan intactas.
const scopeToJs = (configs) =>
  configs.map((config) =>
    config.files || Object.keys(config).every((k) => k === "ignores")
      ? config
      : { ...config, files: jsFiles },
  );

const eslintConfig = defineConfig([
  ...scopeToJs([...nextVitals, ...nextTs]),
  {
    files: ["**/*.css"],
    plugins: { css },
    language: "css/css",
    languageOptions: { customSyntax: tailwind4 },
    extends: ["css/recommended"],
    rules: {
      // Las variables CSS se definen en @theme / otros archivos: no marcarlas.
      "css/no-invalid-properties": ["error", { allowUnknownVariables: true }],
      // background-clip: text etc. están soportados en la práctica.
      "css/use-baseline": "off",
    },
  },
  prettier,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Prototipo de referencia (React global + Babel), no es código del proyecto.
    "resources/**",
  ]),
]);

export default eslintConfig;
