import { describe, expect, it } from "vite-plus/test"

import { omitEmpty } from "~/src/lib/collections/omit-empty"

describe(omitEmpty, () => {
  it("leaves out empty texts, lists and objects, and what has no value", () => {
    expect(
      omitEmpty({ filters: [], page: { index: 1 }, search: "", sorting: ["name"], text: "ada", unset: undefined, view: {} }),
    ).toStrictEqual({
      page: { index: 1 },
      sorting: ["name"],
      text: "ada",
    })
  })
})
