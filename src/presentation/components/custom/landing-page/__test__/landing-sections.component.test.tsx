import { describe, expect, it } from "vite-plus/test"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

import { LANDING_SECTIONS } from "~/src/presentation/components/custom/landing-page/landing-section-registry"

import LANDING_PAGE from "~/content/pages/landing.json"

describe("the landing page's sections", () => {
  it("names every section of the registry once in the content file, and no section the registry lacks", () => {
    const kinds = LANDING_PAGE.sections.map(({ kind }) => kind)

    expect(new Set(kinds).size).toBe(kinds.length)
    expect(kinds.toSorted(codeUnitOrder)).toStrictEqual(Object.keys(LANDING_SECTIONS).toSorted(codeUnitOrder))
  })
})
