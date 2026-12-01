// Hook PostToolUse: formatea con Prettier y valida con ESLint el archivo
// recién creado o editado. En archivos de código elimina además las líneas
// en blanco (y espacios finales) para dejar solo el código. Solo actúa dentro de este proyecto.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { extname, relative, resolve, isAbsolute } from "node:path";

const PRETTIER_EXT = new Set([
  ".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs", ".md", ".mdx", ".css", ".json",
]);
const COMPACT_EXT = new Set([".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs", ".css"]);
const ESLINT_EXT = new Set([".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs", ".css"]);

let input = "";
for await (const chunk of process.stdin) input += chunk;

let filePath;
try {
  filePath = JSON.parse(input)?.tool_input?.file_path;
} catch {
  process.exit(0);
}
if (!filePath) process.exit(0);

const projectDir = resolve(process.env.CLAUDE_PROJECT_DIR ?? process.cwd());
const file = resolve(filePath);
const rel = relative(projectDir, file);
if (rel.startsWith("..") || isAbsolute(rel)) process.exit(0); // fuera del proyecto
if (!existsSync(file) || !PRETTIER_EXT.has(extname(file).toLowerCase())) process.exit(0);

// Se invocan los binarios de node_modules con node directamente (sin shell).
const run = (bin, args) =>
  spawnSync(process.execPath, [resolve(projectDir, "node_modules", bin), ...args], {
    cwd: projectDir,
    encoding: "utf8",
  });

if (COMPACT_EXT.has(extname(file).toLowerCase())) {
  const original = readFileSync(file, "utf8");
  const compact = original
    .replace(/[ \t]+$/gm, "")
    .replace(/(\r?\n)(?:[ \t]*\r?\n)+/g, "$1");
  if (compact !== original) writeFileSync(file, compact);
}

run("prettier/bin/prettier.cjs", ["--write", file]);

if (ESLINT_EXT.has(extname(file).toLowerCase())) {
  const lint = run("eslint/bin/eslint.js", ["--fix", file]);
  if (lint.status !== 0) {
    process.stderr.write(`ESLint encontró errores en ${rel}:\n${lint.stdout}${lint.stderr}`);
    process.exit(2);
  }
}
