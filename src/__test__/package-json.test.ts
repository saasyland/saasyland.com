import { readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { PACKAGE_JSON } from "~/src/platform/toolchain/dependencies"

import { codeUnitOrder } from "~/src/lib/sort-order"

const UNORDERED_MAPS = ["dependencies", "devDependencies", "engines", "overrides", "patchedDependencies"] as const

const VP_CHECK = "vp check"
const REACT_CHECK = "check:react"

const manifest = zod.record(zod.string(), zod.unknown()).parse(JSON.parse(readFileSync(PACKAGE_JSON, "utf8")))

describe("package.json", () => {
  it.each(UNORDERED_MAPS)("keeps the keys of %s in code-unit order", (key) => {
    const names = Object.keys(zod.record(zod.string(), zod.unknown()).parse(manifest[key]))

    expect(names).toStrictEqual(names.toSorted(codeUnitOrder))
  })

  it("keeps trustedDependencies in code-unit order", () => {
    const names = zod.array(zod.string()).parse(manifest["trustedDependencies"])

    expect(names).toStrictEqual(names.toSorted(codeUnitOrder))
  })

  it("runs React Doctor in bun run check, where a warning fails it too", () => {
    const scripts = zod.record(zod.string(), zod.string()).parse(manifest["scripts"])
    const reactDoctor = zod.object({ blocking: zod.string() }).parse(manifest["reactDoctor"])

    expect(scripts[REACT_CHECK]).toBe("react-doctor --no-telemetry --yes")
    expect(scripts["check"]).toContain(`&& bun run ${REACT_CHECK} && ${VP_CHECK} &&`)
    expect(reactDoctor.blocking).toBe("warning")
  })
})
