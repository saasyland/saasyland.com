import { join } from "node:path"
import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { DEPENDENCIES } from "~/src/modules/_core/constants/dependencies"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { SBOM } from "~/src/modules/_core/constants/sbom"

import { missingDependencies, packageOf, verifySbom } from "~/src/lib/ci/verify-sbom"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"
import { captureProgramOutput, withScriptArguments } from "~/src/lib/testing/lib/program-output"

const REACT = "react"
const ROUTER = "@tanstack/react-router"

const component = (purl: string) => ({ purl, version: "1.0.0" })

describe(packageOf, () => {
  it("reads the package name of an npm package URL, scoped or not, without its version or qualifiers", () => {
    expect(packageOf("pkg:npm/react@19.3.1")).toBe(REACT)
    expect(packageOf("pkg:npm/%40tanstack/react-router@1.170.46?vcs_url=x#src")).toBe(ROUTER)
  })
})

describe(missingDependencies, () => {
  it("names each production dependency the SBOM does not list", () => {
    const sbom = { bomFormat: SBOM.FORMAT, components: [component("pkg:npm/react@19.3.1")] }

    expect(missingDependencies({ dependencies: [REACT, ROUTER], sbom })).toStrictEqual([ROUTER])
  })

  it("refuses a file that is not a CycloneDX SBOM of npm packages", () => {
    expect(() => missingDependencies({ dependencies: [], sbom: { bomFormat: "SPDX", components: [] } })).toThrow(zod.ZodError)
    expect(() =>
      missingDependencies({ dependencies: [], sbom: { bomFormat: SBOM.FORMAT, components: [component("pkg:pypi/requests@2.0.0")] } }),
    ).toThrow(zod.ZodError)
  })
})

const CUSTOM_SBOM = "custom.cdx.json"

const project = (): string =>
  createContentDirectory({
    [CUSTOM_SBOM]: JSON.stringify({ bomFormat: SBOM.FORMAT, components: [component("pkg:npm/react@19.3.1")] }),
    [DEPENDENCIES.FILE.PACKAGE_JSON]: JSON.stringify({ dependencies: { [REACT]: "19.3.1", [ROUTER]: "^1.170.46" }, devDependencies: {} }),
    [SBOM.FILE]: JSON.stringify({
      bomFormat: SBOM.FORMAT,
      components: [component("pkg:npm/react@19.3.1"), component("pkg:npm/%40tanstack/react-router@1.170.46")],
    }),
  })

describe(verifySbom, () => {
  it("reads sbom.cdx.json when it is given no file and says that it lists every production dependency", () => {
    const output = captureProgramOutput()

    withScriptArguments([])
    verifySbom(project())

    expect(output.stdout()).toBe(`${SBOM.FILE} lists all 2 production dependencies of package.json.\n`)
    expect(output.exitCode()).toBeUndefined()
  })

  it("names the production dependencies the file it is given leaves out and fails", () => {
    const output = captureProgramOutput()

    withScriptArguments([CUSTOM_SBOM])
    verifySbom(project())

    expect(output.stderr()).toBe(`${CUSTOM_SBOM} does not list the production dependencies ${ROUTER}.\n`)
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
  })

  it("reads a file given by its absolute path", () => {
    const output = captureProgramOutput()
    const root = project()
    const file = join(root, SBOM.FILE)

    withScriptArguments([file])
    verifySbom(root)

    expect(output.stdout()).toBe(`${file} lists all 2 production dependencies of package.json.\n`)
  })
})
