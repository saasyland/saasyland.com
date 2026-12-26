import { describe, expect, it } from "vite-plus/test"

import { FUNNEL_STEPS } from "~/src/data/admin-analytics"

import { funnelRows } from "~/src/lib/admin/sales-funnel"

const [FIRST_STEP, SECOND_STEP, THIRD_STEP, FOURTH_STEP] = FUNNEL_STEPS

const VISITS = 120

const SIGN_UPS = 30

const SALES = 4

const COUNTS = { [FIRST_STEP]: VISITS, [SECOND_STEP]: SIGN_UPS }

describe("funnelRows", () => {
  it("gives one row per step, in the funnel's order", () => {
    expect(funnelRows({}).map(({ step }) => step)).toStrictEqual([...FUNNEL_STEPS])
  })

  it("pairs each counted step with the count of the step before it", () => {
    const [first, second] = funnelRows(COUNTS)

    expect(first).toStrictEqual({ count: { previous: 0, value: VISITS }, step: FIRST_STEP })
    expect(second).toStrictEqual({ count: { previous: VISITS, value: SIGN_UPS }, step: SECOND_STEP })
  })

  it("leaves a step without a count, and gives the step after it no previous count to compare with", () => {
    const rows = funnelRows({ ...COUNTS, [FOURTH_STEP]: SALES })

    expect(rows.find(({ step }) => step === THIRD_STEP)).toStrictEqual({ step: THIRD_STEP })
    expect(rows.find(({ step }) => step === FOURTH_STEP)).toStrictEqual({ count: { previous: 0, value: SALES }, step: FOURTH_STEP })
  })
})
