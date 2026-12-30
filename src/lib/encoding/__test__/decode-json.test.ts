import { describe, expect, it } from "vite-plus/test"

import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { decodeJson } from "~/src/lib/encoding/decode-json"

const schema = testingZodSchemas.nameClaims.nullable()

describe(decodeJson, () => {
  it("returns the value of a JSON text that passes the schema in a list, a null included", () => {
    expect(decodeJson({ schema, text: '{ "name": "Ada" }' })).toStrictEqual([{ name: "Ada" }])
    expect(decodeJson({ schema, text: "null" })).toStrictEqual([null])
  })

  it.each(["{ name", '{ "name": 1 }'])("returns an empty list for %s, which is not JSON or does not pass the schema", (text) => {
    expect(decodeJson({ schema, text })).toStrictEqual([])
  })
})
