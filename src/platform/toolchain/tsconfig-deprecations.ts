import { writeFileSync } from "node:fs"
import { join } from "node:path"
import * as zod from "zod"

import { codeUnitOrder } from "~/src/lib/sort-order"

export const TSCONFIG_SCHEMA_URL = "https://json.schemastore.org/tsconfig.json"

export const TSCONFIG_DEPRECATIONS = "src/platform/toolchain/tsconfig-deprecations.json"

const JSON_INDENT = 2

const optionSchema = zod.object({ deprecated: zod.boolean().optional() })

const optionsSchema = zod.object({ properties: zod.record(zod.string(), optionSchema) })

const compilerOptionsSchema = zod.object({ anyOf: zod.tuple([optionsSchema], zod.unknown()) })

const definitionSchema = zod.object({ properties: zod.object({ compilerOptions: compilerOptionsSchema }) })

const tsconfigSchemaSchema = zod.object({ definitions: zod.object({ compilerOptionsDefinition: definitionSchema }) })

export const deprecatedCompilerOptions = (schema: unknown): string[] => {
  const [{ properties }] = tsconfigSchemaSchema.parse(schema).definitions.compilerOptionsDefinition.properties.compilerOptions.anyOf

  return Object.entries(properties)
    .filter(([, { deprecated }]) => deprecated === true)
    .map(([option]) => option)
    .toSorted(codeUnitOrder)
}

export const readTsconfigSchema = async (fetchUrl: (url: string) => Promise<Response>): Promise<unknown> => {
  const response = await fetchUrl(TSCONFIG_SCHEMA_URL)
  if (!response.ok) {
    throw new Error(`${TSCONFIG_SCHEMA_URL} answered ${response.status}`)
  }

  return response.json()
}

export const recordDeprecatedCompilerOptions = ({ root, schema }: { readonly root: string; readonly schema: unknown }): void => {
  writeFileSync(join(root, TSCONFIG_DEPRECATIONS), `${JSON.stringify(deprecatedCompilerOptions(schema), undefined, JSON_INDENT)}\n`)
}
