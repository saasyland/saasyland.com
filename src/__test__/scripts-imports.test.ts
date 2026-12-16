import { globSync, readFileSync, statSync } from "node:fs"
import { dirname, join, normalize } from "node:path"
import { describe, expect, it } from "vite-plus/test"

const SCRIPTS_FOLDER = "scripts/"
const ALIAS = "~/"
const OUTSIDE_SCRIPTS = globSync(["*.ts", "e2e/**/*.ts", "remotion/**/*.{ts,tsx}", "src/**/*.{ts,tsx}"], {
  exclude: ["**/node_modules/**", "**/__test__/**", "**/*.test.{ts,tsx}"],
}).filter((file) => statSync(file).isFile())
const MODULE_PATH = /["'`](?<path>(?:~\/|\.{1,2}\/)[^"'`\s]+)["'`]/gu

const resolvedPath = ({ file, path }: { file: string; path: string }): string => {
  if (path.startsWith(ALIAS)) {
    return path.slice(ALIAS.length)
  }

  return normalize(join(dirname(file), path))
}

const scriptsImportsOf = ({ file, source }: { file: string; source: string }): string[] =>
  Array.from(source.matchAll(MODULE_PATH), ({ groups }) => groups?.["path"] ?? "").filter((path) =>
    resolvedPath({ file, path }).startsWith(SCRIPTS_FOLDER),
  )

describe("scripts imports", () => {
  it.each([
    ["e2e/specs/seo.spec.ts", 'import { CLIENT_DIR } from "~/scripts/build-output"'],
    ["vite.config.ts", 'const { devWarmup } = await import("./scripts/dev-warmup.ts")'],
    ["vite.config.ts", 'jsPlugins: ["./scripts/radius-lint-plugin.ts"]'],
    ["src/lib/facts.ts", 'import type { Facts } from "../../scripts/repository-facts.ts"'],
    ["src/types/facts.d.ts", 'const facts: import("~/scripts/repository-facts").RepositoryFacts'],
  ])("finds the import of scripts/ in %s: %s", (file, source) => {
    expect(scriptsImportsOf({ file, source })).toHaveLength(1)
  })

  it.each([
    ["src/platform/dev-site-icons.vite.ts", 'spawn(packageManagerExecutable(), ["scripts/site-icon-files.ts"])'],
    ["e2e/playwright.config.ts", 'command: "bun scripts/seed-test.ts"'],
    ["src/platform/lint/radius-plugin.ts", 'import { nameOf } from "./hydration-plugin.ts"'],
    ["src/routes/index.tsx", 'import { ROUTES } from "~/src/routes"'],
    ["src/modules/_core/constants/repository-facts.ts", 'import { facts } from "~/.source/repository-facts/facts"'],
  ])("passes a program run by its path and an import from outside scripts/ in %s: %s", (file, source) => {
    expect(scriptsImportsOf({ file, source })).toStrictEqual([])
  })

  it("runs on every file outside scripts/ and its tests, so scripts/ holds only programs and the code only they use", () => {
    expect(
      OUTSIDE_SCRIPTS.flatMap((file) => scriptsImportsOf({ file, source: readFileSync(file, "utf8") }).map((path) => `${file}: ${path}`)),
    ).toStrictEqual([])
  })
})
