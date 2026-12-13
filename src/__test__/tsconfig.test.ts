import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { posix } from "node:path"
import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { SYSTEM_EXECUTABLE, systemExecutable } from "~/src/lib/executables"

const TYPESCRIPT_FILES = ["*.cts", "*.mts", "*.ts", "*.tsx"]
const REMOTION = "remotion"

const tsconfigSchema = zod.object({ exclude: zod.array(zod.string()).default([]), include: zod.array(zod.string()) })
const manifestSchema = zod.object({ scripts: zod.record(zod.string(), zod.string()) })

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"))

const WEBSITE = tsconfigSchema.parse(readJson("tsconfig.json"))
const VIDEOS = tsconfigSchema.parse(readJson(posix.join(REMOTION, "tsconfig.json")))
const { scripts } = manifestSchema.parse(readJson("package.json"))
const { scripts: videoScripts } = manifestSchema.parse(readJson(posix.join(REMOTION, "package.json")))

const FILES = spawnSync(systemExecutable(SYSTEM_EXECUTABLE.GIT), ["ls-files", "-z", "--", ...TYPESCRIPT_FILES], { encoding: "utf8" })
  .stdout.split("\0")
  .filter((file) => file.length > 0)

const isUnder = (file: string, pattern: string): boolean => posix.matchesGlob(file, pattern) || posix.matchesGlob(file, `${pattern}/**`)

const isInProgram = (file: string, { exclude, include }: zod.infer<typeof tsconfigSchema>): boolean =>
  include.some((pattern) => isUnder(file, pattern)) && !exclude.some((pattern) => isUnder(file, pattern))

const isVideoFile = (file: string): boolean => isUnder(file, REMOTION)

describe("the type check", () => {
  it("reads the TypeScript files that Git tracks, the browser suite and the scripts among them", () => {
    expect(FILES).toStrictEqual(
      expect.arrayContaining(["e2e/global-setup.ts", "scripts/check-features.ts", "vite.config.ts", "remotion/src/index.ts"]),
    )
  })

  it("type-checks every TypeScript file of the website with the root tsconfig.json", () => {
    expect(FILES.filter((file) => !isVideoFile(file) && !isInProgram(file, WEBSITE))).toStrictEqual([])
  })

  it("leaves the Remotion project, which installs its own packages, to its own tsconfig.json and its own check", () => {
    const videoFiles = FILES.filter((file) => isVideoFile(file))

    expect(videoFiles.filter((file) => isInProgram(file, WEBSITE))).toStrictEqual([])
    expect(videoFiles.filter((file) => !isInProgram(posix.relative(REMOTION, file), VIDEOS))).toStrictEqual([])
    expect(videoScripts["check"]).toMatch(/&& tsc$/u)
  })

  it("runs tsc over the whole program at the end of bun run check, after vp check has type-checked the files the linter reads", () => {
    expect(scripts["check:types"]).toBe("tsc --noEmit")
    expect(scripts["check"]).toMatch(/&& vp check && bun run check:types$/u)
    expect(scripts["check:fix"]).toMatch(/&& vp check --fix && bun run check:types$/u)
  })
})
