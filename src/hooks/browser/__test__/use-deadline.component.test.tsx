import { renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { useDeadline } from "~/src/hooks/browser/use-deadline"

import { passTime } from "~/src/lib/testing/lib/clock"

const MILLISECONDS = 1000

beforeEach(() => {
  vi.useFakeTimers()
})

describe(useDeadline, () => {
  it("turns true once the time since mount has passed, and leaves no timer behind", async () => {
    const { result } = renderHook(() => useDeadline(MILLISECONDS))

    expect(result.current).toBe(false)

    await passTime(MILLISECONDS - 1)

    expect(result.current).toBe(false)

    await passTime(1)

    expect(result.current).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
  })

  it("clears its timer when unmounted before the deadline", () => {
    const { unmount } = renderHook(() => useDeadline(MILLISECONDS))

    unmount()

    expect(vi.getTimerCount()).toBe(0)
  })
})
