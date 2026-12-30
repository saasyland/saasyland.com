import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { TIME } from "~/src/modules/_core/constants/time"

import { useCountdown } from "~/src/hooks/browser/use-countdown"

import { passTime } from "~/src/lib/testing/lib/clock"

beforeEach(() => {
  vi.useFakeTimers()
})

describe(useCountdown, () => {
  it("starts no timer until it is started", () => {
    const { result } = renderHook(() => useCountdown())

    expect(result.current.remainingSeconds).toBe(0)
    expect(vi.getTimerCount()).toBe(0)
  })

  it("shows the new length in the render that starts or restarts it", async () => {
    const rendered: number[] = []
    const { result } = renderHook(() => {
      const countdown = useCountdown()
      rendered.push(countdown.remainingSeconds)

      return countdown
    })

    rendered.length = 0
    act(() => {
      result.current.start(10)
    })

    expect(rendered).toStrictEqual([10])

    await passTime(4000)
    rendered.length = 0
    act(() => {
      result.current.start(2)
    })

    expect(rendered).toStrictEqual([2])
  })

  it("counts the seconds down from the clock, and stops at zero", async () => {
    const { result } = renderHook(() => useCountdown())

    expect(result.current.remainingSeconds).toBe(0)

    act(() => {
      result.current.start(3)
    })

    expect(result.current.remainingSeconds).toBe(3)

    await passTime(TIME.MILLISECONDS_PER_SECOND)

    expect(result.current.remainingSeconds).toBe(2)

    await passTime(5000)

    expect(result.current.remainingSeconds).toBe(0)
    expect(vi.getTimerCount()).toBe(0)
  })

  it("restarts from the new length when started again, and leaves no timer behind once unmounted", async () => {
    const { result, unmount } = renderHook(() => useCountdown())

    act(() => {
      result.current.start(10)
    })
    await passTime(4000)
    act(() => {
      result.current.start(2)
    })

    expect(result.current.remainingSeconds).toBe(2)

    unmount()

    expect(vi.getTimerCount()).toBe(0)
  })

  it("keeps the clock of each countdown apart when two run at once", async () => {
    const { result } = renderHook(() => ({ first: useCountdown(), second: useCountdown() }))

    act(() => {
      result.current.first.start(5)
    })
    await passTime(500)
    act(() => {
      result.current.second.start(2)
    })

    expect(result.current.first.remainingSeconds).toBe(5)
    expect(result.current.second.remainingSeconds).toBe(2)

    await passTime(1500)

    expect(result.current.first.remainingSeconds).toBe(3)
    expect(result.current.second.remainingSeconds).toBe(1)

    await passTime(TIME.MILLISECONDS_PER_SECOND)

    expect(result.current.first.remainingSeconds).toBe(2)
    expect(result.current.second.remainingSeconds).toBe(0)

    await passTime(2000)

    expect(result.current.first.remainingSeconds).toBe(0)
    expect(vi.getTimerCount()).toBe(0)
  })
})
