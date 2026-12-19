import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import { createContentDirectory } from "~/src/platform/testing/lib/content-directory"
import {
  TSCONFIG_DEPRECATIONS,
  TSCONFIG_SCHEMA_URL,
  deprecatedCompilerOptions,
  readTsconfigSchema,
  recordDeprecatedCompilerOptions,
} from "~/src/platform/toolchain/tsconfig-deprecations"

const NOT_FOUND = 404

const schemaWith = (properties: Readonly<Record<string, object>>): object => ({
  definitions: { compilerOptionsDefinition: { properties: { compilerOptions: { anyOf: [{ properties }, { type: "null" }] } } } },
})

const SCHEMA = schemaWith({ baseUrl: { deprecated: true }, esModuleInterop: { deprecated: true }, strict: { type: "boolean" } })

describe("the deprecated compiler options", () => {
  it("names, in order, every compiler option the tsconfig schema marks deprecated", () => {
    expect(deprecatedCompilerOptions(SCHEMA)).toStrictEqual(["baseUrl", "esModuleInterop"])
  })

  it("refuses a schema whose compiler options it cannot find, rather than recording none", () => {
    expect(() => deprecatedCompilerOptions({ definitions: {} })).toThrow(/compilerOptionsDefinition/u)
  })

  it("reads the schema from SchemaStore and fails when SchemaStore does not answer with it", async () => {
    const requested: string[] = []
    const fetchUrl = (url: string): Promise<Response> => {
      requested.push(url)

      return Promise.resolve(Response.json(SCHEMA))
    }

    await expect(readTsconfigSchema(fetchUrl)).resolves.toStrictEqual(SCHEMA)
    expect(requested).toStrictEqual([TSCONFIG_SCHEMA_URL])
    await expect(readTsconfigSchema(() => Promise.resolve(new Response("", { status: NOT_FOUND })))).rejects.toThrow(
      `${TSCONFIG_SCHEMA_URL} answered ${NOT_FOUND}`,
    )
  })

  it("records the options as the JSON list that the tsconfig test reads", () => {
    const root = createContentDirectory({ [TSCONFIG_DEPRECATIONS]: "[]\n" })

    recordDeprecatedCompilerOptions({ root, schema: SCHEMA })

    expect(readFileSync(join(root, TSCONFIG_DEPRECATIONS), "utf8")).toBe('[\n  "baseUrl",\n  "esModuleInterop"\n]\n')
  })
})
