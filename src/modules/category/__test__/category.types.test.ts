import { describe, expect, it } from "vite-plus/test"

import { CATEGORY } from "~/src/modules/category/category.constants"
import type { Category } from "~/src/modules/category/category.types"

const CATEGORY_ID = "01900000-0000-7000-8000-000000000003"

const makeCategoryRow = (overrides: Partial<Category["select"]> = {}): Category["select"] => ({
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  description: "",
  icon: CATEGORY.ICON.FOLDER_OPEN,
  id: CATEGORY_ID,
  kind: CATEGORY.KIND.CATEGORY,
  name: "Guides",
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
  visibility: CATEGORY.VISIBILITY.PUBLIC,
  ...overrides,
})

describe("category types", () => {
  it("builds a select row fixture aligned with the category table", () => {
    expect(makeCategoryRow().name).toBe("Guides")
    expect(makeCategoryRow({ kind: CATEGORY.KIND.COLLECTION }).kind).toBe(CATEGORY.KIND.COLLECTION)
  })
})
