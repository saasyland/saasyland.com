import { globSync, readFileSync, statSync } from "node:fs"
import { basename, dirname, extname, join, normalize } from "node:path"
import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

const SCRIPTS_FOLDER = "scripts/"
const ALIAS = "~/"
const SCRIPT = `${ALIAS}${SCRIPTS_FOLDER}`
const TEST_SUFFIX = ".test.ts"
const SOURCE_FILES = globSync(["*.ts", "{e2e,remotion,scripts,src}/**/*.{ts,tsx}"], { exclude: ["**/node_modules/**"] }).filter((file) =>
  statSync(file).isFile(),
)
const MODULE_PATH = /["'`](?<path>(?:~\/|\.{1,2}\/)[^"'`\s]+)["'`]/gu

const modulePathSchema = zod.object({ path: zod.string() })

const resolvedPath = ({ file, path }: { file: string; path: string }): string => {
  if (path.startsWith(ALIAS)) {
    return path.slice(ALIAS.length)
  }

  return normalize(join(dirname(file), path))
}

const isOwnTest = ({ file, program }: { file: string; program: string }): boolean =>
  !file.startsWith(SCRIPTS_FOLDER) && basename(file) === `${basename(program, extname(program))}${TEST_SUFFIX}`

const scriptsImportProblems = ({ file, source }: { file: string; source: string }): string[] =>
  Array.from(source.matchAll(MODULE_PATH), ({ groups }) => resolvedPath({ file, path: modulePathSchema.parse(groups).path }))
    .filter((program) => program.startsWith(SCRIPTS_FOLDER) && !isOwnTest({ file, program }))
    .map((program) => `${file}: ${program}`)

describe("scripts imports", () => {
  it.each([
    ["scripts/landing-videos.ts", 'import { collectRepositoryFacts } from "./repository-facts"'],
    ["scripts/check-i18n.test.ts", 'import { missingKeys } from "./check-i18n"'],
    ["src/platform/translations/__test__/rendered-headings.test.ts", `import { renderedMessageKeys } from "${SCRIPT}check-i18n"`],
    ["src/__test__/readme.test.ts", `import { collectSeededAccounts } from "${SCRIPT}repository-facts"`],
    ["vite.config.ts", `const { devWarmup } = await import("./${SCRIPTS_FOLDER}dev-warmup.ts")`],
    ["src/types/facts.d.ts", `const facts: import("${SCRIPT}repository-facts").RepositoryFacts`],
  ])("fails an import of scripts/ from %s, which is not the program's own test: %s", (file, source) => {
    expect(scriptsImportProblems({ file, source })).toHaveLength(1)
  })

  it.each([
    ["src/__test__/check-i18n.test.ts", `import { missingKeys } from "${SCRIPT}check-i18n"`],
    [
      "src/integrations/use-intl/__test__/check-message-formats.test.ts",
      `import { messageProblems } from "../../../../${SCRIPTS_FOLDER}check-message-formats.ts"`,
    ],
    ["src/platform/dev-site-icons.vite.ts", 'spawn(packageManagerExecutable(), ["scripts/site-icon-files.ts"])'],
    ["e2e/playwright.config.ts", 'command: "bun scripts/seed-test.ts"'],
    ["scripts/generate-routes.ts", 'import { ROUTES } from "../src/routes"'],
  ])(
    "passes an import by the program's own test, a program run by its path and an import from outside scripts/ in %s: %s",
    (file, source) => {
      expect(scriptsImportProblems({ file, source })).toStrictEqual([])
    },
  )

  it("runs on every TypeScript file, so scripts/ holds only programs: none imports another, and only its own test imports one", () => {
    expect(SOURCE_FILES.flatMap((file) => scriptsImportProblems({ file, source: readFileSync(file, "utf8") }))).toStrictEqual([])
  })
})
