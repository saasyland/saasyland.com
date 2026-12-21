import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { useDeadline } from "~/src/hooks/use-deadline"

const MILLISECONDS = 1000

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe("useDeadline", () => {
  it("turns true once the time since mount has passed, and leaves no timer behind", () => {
    const { result } = renderHook(() => useDeadline(MILLISECONDS))

    expect(result.current).toBe(false)

    act(() => {
      vi.advanceTimersByTime(MILLISECONDS - 1)
    })

    expect(result.current).toBe(false)

    act(() => {
      vi.advanceTimersByTime(1)
    })

    expect(result.current).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
  })

  it("clears its timer when unmounted before the deadline", () => {
    const { unmount } = renderHook(() => useDeadline(MILLISECONDS))

    unmount()

    expect(vi.getTimerCount()).toBe(0)
  })
})
