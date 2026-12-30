import { globSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { DOCS_ICONS, docsIcon } from "~/src/integrations/fumadocs/fumadocs.icons"

import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { readJson } from "~/src/lib/programs/read-json"

const META_ICONS = new Set(
  globSync("content/docs/**/meta.*.json").flatMap((file) => readJson({ path: file, schema: testingZodSchemas.docsMeta }).icon ?? []),
)

describe("docs icons", () => {
  it("imports exactly the icons the meta files name", () => {
    expect([...META_ICONS].toSorted(codeUnitOrder)).toStrictEqual(Object.keys(DOCS_ICONS).toSorted(codeUnitOrder))
  })

  it("renders the named icon and nothing for a folder without one", () => {
    expect(docsIcon("Rocket")).toMatchObject({ type: DOCS_ICONS["Rocket"] })
    expect(docsIcon(undefined)).toBeUndefined()
  })
})
