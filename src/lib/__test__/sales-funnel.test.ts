import { describe, expect, it } from "vite-plus/test"

import { FUNNEL_STEPS } from "~/src/data/admin-analytics"

import { funnelRows } from "~/src/lib/sales-funnel"

const [FIRST_STEP, SECOND_STEP, THIRD_STEP, FOURTH_STEP] = FUNNEL_STEPS

const VISITS = 120

const SIGN_UPS = 30

const COUNTS = { [FIRST_STEP]: VISITS, [SECOND_STEP]: SIGN_UPS }

describe("funnelRows", () => {
  it("gives one row per step, in the funnel's order", () => {
    expect(funnelRows({}).map(({ step }) => step)).toStrictEqual([...FUNNEL_STEPS])
  })

  it("pairs each counted step with the count of the step before it", () => {
    const [first, second] = funnelRows(COUNTS)

    expect(first).toStrictEqual({ previous: undefined, step: FIRST_STEP, value: VISITS })
    expect(second).toStrictEqual({ previous: VISITS, step: SECOND_STEP, value: SIGN_UPS })
  })

  it("leaves a step without a count, and the step after it without a previous count", () => {
    const rows = funnelRows(COUNTS)

    expect(rows.find(({ step }) => step === THIRD_STEP)).toStrictEqual({ previous: SIGN_UPS, step: THIRD_STEP, value: undefined })
    expect(rows.find(({ step }) => step === FOURTH_STEP)).toStrictEqual({ previous: undefined, step: FOURTH_STEP, value: undefined })
  })
})
