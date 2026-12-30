import { resolve } from "node:path"
import process from "node:process"
import type * as zod from "zod"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { SBOM } from "~/src/modules/_core/constants/sbom"
import { ciZodSchemas } from "~/src/modules/_core/zod/ci"

import { readManifest } from "~/src/lib/dependencies/packages"
import { runProgram, scriptArguments } from "~/src/lib/programs/executables"
import { readJson } from "~/src/lib/programs/read-json"

const VERSION_SEPARATOR = "@"
const QUALIFIERS = /[?#].*/u

export const packageOf = (purl: string): string => {
  const coordinates = decodeURIComponent(purl.slice(SBOM.PACKAGE_URL_PREFIX.length).replace(QUALIFIERS, ""))

  return coordinates.slice(0, coordinates.lastIndexOf(VERSION_SEPARATOR))
}

export const missingDependencies = ({
  dependencies,
  sbom,
}: {
  readonly dependencies: readonly string[]
  readonly sbom: zod.infer<typeof ciZodSchemas.sbom>
}): string[] => {
  const listed = new Set(sbom.components.map(({ purl }) => packageOf(purl)))

  return dependencies.filter((name) => !listed.has(name))
}

export const verifySbom = (root = process.cwd()): void => {
  const [file = SBOM.FILE] = scriptArguments()
  const sbom = readJson({ path: resolve(root, file), schema: ciZodSchemas.sbom })
  const dependencies = Object.keys(readManifest(root).dependencies)
  const missing = missingDependencies({ dependencies, sbom })

  if (missing.length === 0) {
    console.log(`${file} lists all ${dependencies.length} production dependencies of package.json.`)

    return
  }

  console.error(`${file} does not list the production dependencies ${missing.join(", ")}.`)
  process.exitCode = PROGRAMS.EXIT_CODE.FAILURE
}

runProgram({ main: verifySbom, meta: import.meta })
