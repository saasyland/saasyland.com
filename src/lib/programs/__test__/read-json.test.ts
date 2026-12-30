import { join } from "node:path"
import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { readJson } from "~/src/lib/programs/read-json"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"

const FILE = "plan.json"

const schema = testingZodSchemas.nameClaims

const pathOf = (text: string): string => join(createContentDirectory({ [FILE]: text }), FILE)

describe(readJson, () => {
  it("returns what the schema reads in a JSON file, without the keys it does not name", () => {
    expect(readJson({ path: pathOf('{ "extra": true, "name": "Ada" }'), schema })).toStrictEqual({ name: "Ada" })
  })

  it("refuses a file that does not pass the schema or is not JSON", () => {
    expect(() => readJson({ path: pathOf('{ "name": 1 }'), schema })).toThrow(zod.ZodError)
    expect(() => readJson({ path: pathOf("{ name"), schema })).toThrow(SyntaxError)
  })
})
