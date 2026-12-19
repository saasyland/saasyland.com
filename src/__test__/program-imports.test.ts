import { globSync, readFileSync, statSync } from "node:fs"
import { basename, dirname, extname, join, normalize } from "node:path"
import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { PROGRAM_FOLDERS } from "~/src/platform/programs"

const ALIAS = "~/"
const TEST_SUFFIX = ".test.ts"
const SCRIPTS = `${ALIAS}scripts/`
const CHECKS = `${ALIAS}src/platform/checks/`
const BUILD = `${ALIAS}src/platform/build/`
const SOURCE_FILES = globSync(["*.ts", "{e2e,remotion,scripts,src}/**/*.{ts,tsx}"], { exclude: ["**/node_modules/**"] }).filter((file) =>
  statSync(file).isFile(),
)
const MODULE_PATH =
  /(?:\bfrom\s+|\bimport\(\s*|\bvi\.(?:mock|doMock|unmock|importActual|importMock)\(\s*)["'`](?<path>(?:~\/|\.{1,2}\/)[^"'`\s]+)["'`]/gu

const modulePathSchema = zod.object({ path: zod.string() })

const resolvedPath = ({ file, path }: { readonly file: string; readonly path: string }): string => {
  if (path.startsWith(ALIAS)) {
    return path.slice(ALIAS.length)
  }

  return normalize(join(dirname(file), path))
}

const isProgram = (path: string): boolean => PROGRAM_FOLDERS.some((folder) => folder === dirname(path))

const isOwnTest = ({ file, program }: { readonly file: string; readonly program: string }): boolean =>
  !isProgram(file) && basename(file) === `${basename(program, extname(program))}${TEST_SUFFIX}`

const programImportProblems = ({ file, source }: { readonly file: string; readonly source: string }): string[] =>
  Array.from(source.matchAll(MODULE_PATH), ({ groups }) => resolvedPath({ file, path: modulePathSchema.parse(groups).path }))
    .filter((program) => isProgram(program) && !isOwnTest({ file, program }))
    .map((program) => `${file}: ${program}`)

describe("program imports", () => {
  it.each([
    ["scripts/remotion-landing-videos.ts", 'import { collectRepositoryFacts } from "./repository-facts"'],
    ["src/platform/checks/check-content.ts", 'import { listFiles } from "./check-docs-anchors"'],
    ["src/platform/build/verify-build.ts", 'import { CHECKED_ROUTES } from "../ci/verify-cli-journey"'],
    ["src/platform/translations/__test__/rendered-headings.test.ts", `import { renderedMessageKeys } from "${CHECKS}check-i18n"`],
    ["src/__test__/readme.test.ts", `import { collectSeededAccounts } from "${SCRIPTS}seed-local"`],
    ["vite.config.ts", 'const { devWarmup } = await import("./scripts/dev-warmup.ts")'],
    ["src/types/facts.d.ts", `const facts: import("${BUILD}generate-repository-facts").RepositoryFacts`],
  ])("fails an import of a program from %s, which is not the program's own test: %s", (file, source) => {
    expect(programImportProblems({ file, source })).toHaveLength(1)
  })

  it.each([
    ["src/platform/checks/__test__/check-i18n.test.ts", `import { missingKeys } from "${CHECKS}check-i18n"`],
    ["src/platform/checks/__test__/check-message-formats.test.ts", 'import { messageProblems } from "../check-message-formats.ts"'],
    ["src/__test__/enqueue-pr.test.ts", `import { queuedPullRequest } from "${SCRIPTS}enqueue-pr"`],
    ["src/platform/dev-site-icons.vite.ts", 'spawn(packageManagerExecutable(), ["src/platform/build/write-site-icons.ts"])'],
    ["e2e/playwright.config.ts", 'command: "bun scripts/seed-test.ts"'],
    ["src/platform/checks/__test__/check-skills.test.ts", 'const OUTSIDE = "../outside.txt"'],
    ["src/platform/build/generate-routes.ts", 'import { ROUTES } from "../../routes"'],
    ["src/platform/checks/check-content.ts", 'import { listFiles } from "~/src/platform/docs-checks"'],
  ])(
    "passes an import by the program's own test, a program run by its path, a path that is only data and an import of code that is not a program in %s: %s",
    (file, source) => {
      expect(programImportProblems({ file, source })).toStrictEqual([])
    },
  )

  it("runs on every TypeScript file, so a program folder holds only programs: none imports another, and only its own test imports one", () => {
    expect(SOURCE_FILES.flatMap((file) => programImportProblems({ file, source: readFileSync(file, "utf8") }))).toStrictEqual([])
  })
})
