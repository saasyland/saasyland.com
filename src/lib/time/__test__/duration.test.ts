import { describe, expect, it, vi } from "vite-plus/test"

import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"

import { formatClock, parseClock, wait, wholeMinutes } from "~/src/lib/time/duration"

describe("formatClock", () => {
  it.each([
    { clock: "0:00", milliseconds: 0 },
    { clock: "0:01", milliseconds: 1499 },
    { clock: "0:02", milliseconds: 1500 },
    { clock: "12:34", milliseconds: 754_000 },
    { clock: "59:59", milliseconds: 3_599_000 },
    { clock: "1:00:00", milliseconds: 3_600_000 },
    { clock: "2:03:04", milliseconds: 7_384_000 },
  ])("formats $milliseconds ms as $clock", ({ clock, milliseconds }) => {
    expect(formatClock(milliseconds)).toBe(clock)
  })
})

describe("parseClock", () => {
  it.each([
    { clock: "0:00", seconds: 0 },
    { clock: "2:15", seconds: 135 },
    { clock: " 12:34 ", seconds: 754 },
    { clock: "75:00", seconds: 4500 },
    { clock: "1:02:03", seconds: 3723 },
  ])("reads $clock as $seconds seconds", ({ clock, seconds }) => {
    expect(parseClock(clock)).toBe(seconds)
  })

  it.each(["", "2", "2:5", "2:60", "1:60:00", "1:2:03", "a:bc", "-1:00"])("refuses %j", (clock) => {
    expect(parseClock(clock)).toBeUndefined()
  })

  it("reads every clock that formatClock writes", () => {
    for (const milliseconds of [0, 59_000, 3_599_000, 3_600_000, 7_384_000]) {
      expect(parseClock(formatClock(milliseconds))).toBe(milliseconds / MILLISECONDS_PER_SECOND)
    }
  })
})

describe("wholeMinutes", () => {
  it.each([
    [0, 0],
    [2000, 1],
    [60_000, 1],
    [375_000, 7],
  ])("rounds %d ms up to %d minutes", (milliseconds, minutes) => {
    expect(wholeMinutes(milliseconds)).toBe(minutes)
  })
})

describe("wait", () => {
  it("resolves after the given time and not before", async () => {
    vi.useFakeTimers()
    const settled = vi.fn<() => void>()
    const waiting = wait(MILLISECONDS_PER_SECOND).then(settled)

    await vi.advanceTimersByTimeAsync(999)

    expect(settled).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1)
    await waiting

    expect(settled).toHaveBeenCalledOnce()

    vi.useRealTimers()
  })
})
