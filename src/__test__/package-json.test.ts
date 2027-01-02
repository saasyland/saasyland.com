import { existsSync, readFileSync, statSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import reactDoctor from "~/src/integrations/react-doctor/doctor.config"

import { DEPENDENCIES } from "~/src/modules/_core/constants/dependencies"
import { repositoryZodSchemas } from "~/src/modules/_core/zod/repository"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { lockedPackages } from "~/src/lib/dependencies/packages"
import { readJson } from "~/src/lib/programs/read-json"

const UNORDERED_MAPS = ["dependencies", "devDependencies", "engines", "overrides", "patchedDependencies"] as const

const VP_CHECK = "vp check"
const REACT_CHECK = "check:react"

const manifest = readJson({ path: DEPENDENCIES.FILE.PACKAGE_JSON, schema: testingZodSchemas.record })

describe("package.json", () => {
  it.each(UNORDERED_MAPS)("keeps the keys of %s in code-unit order", (key) => {
    const names = Object.keys(testingZodSchemas.record.parse(manifest[key]))

    expect(names).toStrictEqual(names.toSorted(codeUnitOrder))
  })

  it("keeps trustedDependencies in code-unit order", () => {
    const names = testingZodSchemas.texts.parse(manifest["trustedDependencies"])

    expect(names).toStrictEqual(names.toSorted(codeUnitOrder))
  })

  it("patches only versions that bun.lock installs, because Bun only warns about a patch that no longer applies", () => {
    const installed = new Set(lockedPackages(readFileSync(DEPENDENCIES.FILE.BUN_LOCK, "utf8")))
    const patched = Object.keys(testingZodSchemas.record.parse(manifest["patchedDependencies"]))

    expect(patched.filter((release) => !installed.has(release))).toStrictEqual([])
  })

  it("runs React Doctor in bun run check, where a warning fails it too", () => {
    const scripts = testingZodSchemas.textRecord.parse(manifest["scripts"])
    const { blocking } = repositoryZodSchemas.reactDoctor.parse(reactDoctor)

    expect(scripts[REACT_CHECK]).toBe("react-doctor src/integrations/react-doctor --no-telemetry --yes --verbose")
    expect(scripts["check"]).toContain(`&& bun run ${REACT_CHECK} && ${VP_CHECK} &&`)
    expect(blocking).toBe("warning")
  })

  it("switches off one React Doctor rule, which server-function-method.test.ts replaces, and skips no directory: every other exception names one rule and the files it is wrong about", () => {
    const { ignore } = repositoryZodSchemas.reactDoctor.parse(reactDoctor)
    const files = ignore.overrides.flatMap((override) => override.files)

    expect(ignore.overrides.map(({ rules }) => rules)).toStrictEqual(
      [...new Set(ignore.overrides.flatMap(({ rules }) => rules))].map((rule) => [rule]),
    )
    expect(files.filter((file) => !existsSync(file))).toStrictEqual([])
    expect(files.filter((file) => !statSync(file).isFile())).toStrictEqual([])
  })
})
