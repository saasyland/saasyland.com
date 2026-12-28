import { describe, expect, it } from "vite-plus/test"

import { FEATURE } from "~/src/modules/_core/constants/feature"
import { generationStatus, isAvailable } from "~/src/modules/_core/utils/feature"

describe("the status of a part", () => {
  it("calls a part that the templates generate available, and any other part arriving", () => {
    expect(generationStatus(true)).toBe(FEATURE.STATUS.AVAILABLE)
    expect(generationStatus(false)).toBe(FEATURE.STATUS.ARRIVING)
  })

  it("tells an available feature from the ones that are still to come", () => {
    expect(isAvailable(FEATURE.STATUS.AVAILABLE)).toBe(true)
    expect(isAvailable(FEATURE.STATUS.ARRIVING)).toBe(false)
  })
})
