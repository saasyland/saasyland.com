import { globSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { DOCS_ICONS, docsIcon } from "~/src/integrations/fumadocs/fumadocs.icons"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

const metaSchema = zod.object({ icon: zod.string().optional() })

const META_ICONS = new Set(
  globSync("content/docs/**/meta.*.json")
    .map((file) => metaSchema.parse(JSON.parse(readFileSync(file, "utf8"))).icon)
    .filter((icon) => icon !== undefined),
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
