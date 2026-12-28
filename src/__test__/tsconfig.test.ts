import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { posix } from "node:path"
import { describe, expect, it } from "vite-plus/test"
import type * as zod from "zod"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { checksZodSchemas } from "~/src/modules/_core/zod/checks"
import { repositoryZodSchemas } from "~/src/modules/_core/zod/repository"

import { systemExecutable } from "~/src/lib/programs/executables"

const TYPESCRIPT_FILES = ["*.cts", "*.mts", "*.ts", "*.tsx"]
const REMOTION = "remotion"

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"))

const WEBSITE = repositoryZodSchemas.tsconfig.parse(readJson("tsconfig.json"))
const VIDEOS = repositoryZodSchemas.tsconfig.parse(readJson(posix.join(REMOTION, "tsconfig.json")))
const WEBSITE_MANIFEST = checksZodSchemas.packageManifest.parse(readJson("package.json"))
const VIDEOS_MANIFEST = checksZodSchemas.packageManifest.parse(readJson(posix.join(REMOTION, "package.json")))

const trackedFiles = (patterns: readonly string[]): string[] =>
  spawnSync(systemExecutable({ name: PROGRAMS.SYSTEM.GIT }), ["ls-files", "-z", "--", ...patterns], { encoding: "utf8" })
    .stdout.split("\0")
    .filter(Boolean)

const CONFIGS = trackedFiles(["*tsconfig*.json"])
const FILES = trackedFiles(TYPESCRIPT_FILES)

const isUnder = ({ file, pattern }: { readonly file: string; readonly pattern: string }): boolean => {
  const glob = posix.normalize(pattern)

  return posix.matchesGlob(file, glob) || posix.matchesGlob(file, `${glob}/**`)
}

const isInProgram = ({
  file,
  tsconfig: { exclude, include },
}: {
  readonly file: string
  readonly tsconfig: zod.infer<typeof repositoryZodSchemas.tsconfig>
}): boolean => include.some((pattern) => isUnder({ file, pattern })) && !exclude.some((pattern) => isUnder({ file, pattern }))

const isVideoFile = (file: string): boolean => isUnder({ file, pattern: REMOTION })

describe("the type check", () => {
  it("reads the TypeScript files that Git tracks, the browser suite and the scripts among them", () => {
    expect(FILES).toStrictEqual(
      expect.arrayContaining(["e2e/global-setup.ts", "src/lib/checks/check-features.ts", "vite.config.ts", "remotion/src/index.ts"]),
    )
  })

  it("type-checks every TypeScript file of the website, the browser suite included, with the one tsconfig.json at the root", () => {
    expect(FILES.filter((file) => !isVideoFile(file)).filter((file) => !isInProgram({ file, tsconfig: WEBSITE }))).toStrictEqual([])
    expect(CONFIGS).toStrictEqual([posix.join(REMOTION, "tsconfig.json"), "tsconfig.json"])
  })

  it("leaves the Remotion project, which installs its own packages, to its own tsconfig.json and its own check", () => {
    const videoFiles = FILES.filter((file) => isVideoFile(file))

    expect(videoFiles.filter((file) => isInProgram({ file, tsconfig: WEBSITE }))).toStrictEqual([])
    expect(videoFiles.filter((file) => !isInProgram({ file: posix.relative(REMOTION, file), tsconfig: VIDEOS }))).toStrictEqual([])
    expect(VIDEOS_MANIFEST.scripts["check"]).toMatch(/&& tsc$/u)
  })

  it("runs tsc at the end of bun run check, after vp check has type-checked the files the linter reads", () => {
    expect(WEBSITE_MANIFEST.scripts["check:types"]).toBe("tsc --noEmit")
    expect(WEBSITE_MANIFEST.scripts["check"]).toMatch(/&& vp check && bun run check:types$/u)
    expect(WEBSITE_MANIFEST.scripts["check:fix"]).toMatch(/&& vp check --fix && bun run check:types$/u)
  })

  it("keeps every strict option on, and verbatimModuleSyntax out, with which server code reaches the client's bundle", () => {
    expect(WEBSITE.compilerOptions).toMatchObject({
      allowUnreachableCode: false,
      allowUnusedLabels: false,
      erasableSyntaxOnly: true,
      exactOptionalPropertyTypes: true,
      noFallthroughCasesInSwitch: true,
      noImplicitOverride: true,
      noPropertyAccessFromIndexSignature: true,
      noUncheckedIndexedAccess: true,
      noUncheckedSideEffectImports: true,
      noUnusedLocals: true,
      noUnusedParameters: true,
      strict: true,
    })
    expect(WEBSITE.compilerOptions).not.toHaveProperty("verbatimModuleSyntax")
  })
})
