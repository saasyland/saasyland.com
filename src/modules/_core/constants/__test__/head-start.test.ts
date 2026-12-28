import { TEMPLATE_LAYER } from "@saasyland/stack/cli"
import { describe, expect, it } from "vite-plus/test"

import { HEAD_START } from "~/src/modules/_core/constants/head-start"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { totalOf } from "~/src/lib/collections/total"

import blogMessages from "~/messages/en-US/pages.blog.json"

describe("the head start", () => {
  it("itemises each part of the default project once, with a layer and a low estimate below the high one", () => {
    expect(new Set(HEAD_START.ROWS.map(({ id }) => id)).size).toBe(HEAD_START.ROWS.length)

    for (const { high, layers, low } of HEAD_START.ROWS) {
      expect(layers.length).toBeGreaterThan(0)
      expect(Object.values(TEMPLATE_LAYER)).toStrictEqual(expect.arrayContaining([...layers]))
      expect(low).toBeGreaterThan(0)
      expect(high).toBeGreaterThan(low)
    }

    expect(Object.keys(blogMessages.headStart.rows).toSorted(codeUnitOrder)).toStrictEqual(
      HEAD_START.ROWS.map(({ id }) => id).toSorted(codeUnitOrder),
    )
  })

  it("adds the rows up, and claims no more than the low total supports or the site ever claimed", () => {
    const { headStartHighHours, headStartHours, headStartLowHours } = REPOSITORY_FACTS

    expect(headStartLowHours).toBe(totalOf({ rows: HEAD_START.ROWS, value: ({ low }) => low }))
    expect(headStartHighHours).toBe(totalOf({ rows: HEAD_START.ROWS, value: ({ high }) => high }))
    expect(headStartHours).toBeLessThanOrEqual(headStartLowHours)
    expect(headStartHours).toBeLessThanOrEqual(HEAD_START.CLAIM_MAX_HOURS)
    expect(headStartHours % HEAD_START.ROUNDING_HOURS).toBe(0)
  })
})
