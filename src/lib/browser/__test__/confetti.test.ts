import confetti from "canvas-confetti"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { triggerConfetti } from "~/src/lib/browser/confetti"

vi.mock(import("canvas-confetti"), { spy: true })

beforeEach(() => {
  vi.mocked(confetti).mockReturnValue(null)
  vi.spyOn(confetti, "reset").mockReturnValue(vi.fn<() => void>())
})

describe(triggerConfetti, () => {
  it("fires the configured bursts with a shared origin and 200 particles in total, and none for a visitor who prefers reduced motion", () => {
    triggerConfetti()

    const { calls } = vi.mocked(confetti).mock

    expect(calls).toHaveLength(5)
    expect(calls.map(([options]) => options?.particleCount)).toStrictEqual([50, 40, 70, 20, 20])

    for (const [options] of calls) {
      expect(options?.origin?.y).toBeCloseTo(0.7)
    }

    expect(calls.map(([options]) => options?.spread)).toStrictEqual([26, 60, 100, 120, 120])
    expect(calls).toContainEqual([expect.objectContaining({ decay: 0.91, scalar: 0.8 })])
    expect(calls.map(([options]) => options?.disableForReducedMotion)).toStrictEqual(calls.map(() => true))
  })

  it("clears the confetti when it is stopped, so none falls on the next page", () => {
    const stop = triggerConfetti()

    expect(confetti.reset).not.toHaveBeenCalled()

    stop()

    expect(confetti.reset).toHaveBeenCalledOnce()
  })
})
