import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { posix } from "node:path"
import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { SYSTEM_EXECUTABLE, systemExecutable } from "~/src/platform/executables"
import { TSCONFIG_DEPRECATIONS } from "~/src/platform/toolchain/tsconfig-deprecations"

const TYPESCRIPT_FILES = ["*.cts", "*.mts", "*.ts", "*.tsx"]
const REMOTION = "remotion"
const BROWSER_SUITE = "e2e"

const tsconfigSchema = zod.object({ exclude: zod.array(zod.string()).default([]), include: zod.array(zod.string()) })
const manifestSchema = zod.object({ scripts: zod.record(zod.string(), zod.string()) })

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"))

const WEBSITE = tsconfigSchema.parse(readJson("tsconfig.json"))
const VIDEOS = tsconfigSchema.parse(readJson(posix.join(REMOTION, "tsconfig.json")))
const BROWSER_TESTS = tsconfigSchema.parse(readJson(posix.join(BROWSER_SUITE, "tsconfig.json")))
const { scripts } = manifestSchema.parse(readJson("package.json"))
const { scripts: videoScripts } = manifestSchema.parse(readJson(posix.join(REMOTION, "package.json")))

const FILES = spawnSync(systemExecutable({ name: SYSTEM_EXECUTABLE.GIT }), ["ls-files", "-z", "--", ...TYPESCRIPT_FILES], {
  encoding: "utf8",
})
  .stdout.split("\0")
  .filter((file) => file.length > 0)

const isUnder = ({ file, pattern }: { readonly file: string; readonly pattern: string }): boolean => {
  const glob = posix.normalize(pattern)

  return posix.matchesGlob(file, glob) || posix.matchesGlob(file, `${glob}/**`)
}

const isInProgram = ({
  file,
  tsconfig: { exclude, include },
}: {
  readonly file: string
  readonly tsconfig: zod.infer<typeof tsconfigSchema>
}): boolean => include.some((pattern) => isUnder({ file, pattern })) && !exclude.some((pattern) => isUnder({ file, pattern }))

const isVideoFile = (file: string): boolean => isUnder({ file, pattern: REMOTION })

const isBrowserTest = (file: string): boolean =>
  isUnder({ file, pattern: BROWSER_SUITE }) && isInProgram({ file: posix.relative(BROWSER_SUITE, file), tsconfig: BROWSER_TESTS })

describe("the type check", () => {
  it("reads the TypeScript files that Git tracks, the browser suite and the scripts among them", () => {
    expect(FILES).toStrictEqual(
      expect.arrayContaining(["e2e/global-setup.ts", "src/platform/checks/check-features.ts", "vite.config.ts", "remotion/src/index.ts"]),
    )
  })

  it("type-checks every TypeScript file of the website with the root tsconfig.json or, for the browser suite, with e2e/tsconfig.json", () => {
    expect(FILES.filter((file) => !isVideoFile(file) && !isInProgram({ file, tsconfig: WEBSITE }) && !isBrowserTest(file))).toStrictEqual(
      [],
    )
  })

  it("checks the browser suite with DOM types only, and leaves the e2e files that run in a Worker to the root program and its Worker types", () => {
    const browserSuite = FILES.filter((file) => isUnder({ file, pattern: BROWSER_SUITE }))

    expect(browserSuite.filter((file) => isBrowserTest(file) === isInProgram({ file, tsconfig: WEBSITE }))).toStrictEqual([])
    expect(browserSuite.filter((file) => isInProgram({ file, tsconfig: WEBSITE }))).toStrictEqual(
      expect.arrayContaining(["e2e/data/seed.ts", "e2e/data/worker.ts", "e2e/data/auth.worker.ts", "e2e/data/auth.seed.ts"]),
    )
    expect(WEBSITE.include).toContain(".cloudflare/types")
    expect(
      BROWSER_TESTS.include.some((pattern) =>
        isUnder({ file: ".cloudflare/types/index.d.ts", pattern: posix.join(BROWSER_SUITE, pattern) }),
      ),
    ).toBe(false)
  })

  it("leaves the Remotion project, which installs its own packages, to its own tsconfig.json and its own check", () => {
    const videoFiles = FILES.filter((file) => isVideoFile(file))

    expect(videoFiles.filter((file) => isInProgram({ file, tsconfig: WEBSITE }))).toStrictEqual([])
    expect(videoFiles.filter((file) => !isInProgram({ file: posix.relative(REMOTION, file), tsconfig: VIDEOS }))).toStrictEqual([])
    expect(videoScripts["check"]).toMatch(/&& tsc$/u)
  })

  it("runs tsc over both programs at the end of bun run check, after vp check has type-checked the files the linter reads", () => {
    expect(scripts["check:types"]).toBe(`tsc --noEmit && tsc --noEmit -p ${BROWSER_SUITE}`)
    expect(scripts["check"]).toMatch(/&& vp check && bun run check:types$/u)
    expect(scripts["check:fix"]).toMatch(/&& vp check --fix && bun run check:types$/u)
  })
})

const compilerOptionsSchema = zod.object({ compilerOptions: zod.record(zod.string(), zod.unknown()).default({}) })
const DEPRECATED_OPTIONS = zod.array(zod.string()).parse(readJson(TSCONFIG_DEPRECATIONS))
const TSCONFIG_FILES = spawnSync(
  systemExecutable({ name: SYSTEM_EXECUTABLE.GIT }),
  ["ls-files", "-z", "--", ":(glob)**/tsconfig.json", ":(glob)**/tsconfig.*.json"],
  {
    encoding: "utf8",
  },
)
  .stdout.split("\0")
  .filter((file) => file.length > 0)

describe("the compiler options", () => {
  it("reads every tsconfig.json that Git tracks", () => {
    expect(TSCONFIG_FILES).toStrictEqual(expect.arrayContaining(["tsconfig.json", "e2e/tsconfig.json", "remotion/tsconfig.json"]))
  })

  it.each(TSCONFIG_FILES)("sets in %s no option that the tsconfig schema marks deprecated", (file) => {
    const { compilerOptions } = compilerOptionsSchema.parse(readJson(file))

    expect(Object.keys(compilerOptions).filter((option) => DEPRECATED_OPTIONS.includes(option))).toStrictEqual([])
  })
})
