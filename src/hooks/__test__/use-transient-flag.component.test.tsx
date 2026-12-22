import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test"

import { useTransientFlag } from "~/src/hooks/use-transient-flag"

const MILLISECONDS = 1000

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

const renderFlag = () =>
  renderHook(() => {
    const [isRaised, raise, lower] = useTransientFlag(MILLISECONDS)

    return { isRaised, lower, raise }
  })

it("raises the flag and lowers it again after the given time", () => {
  const { result } = renderFlag()

  expect(result.current.isRaised).toBe(false)

  act(() => {
    result.current.raise()
  })

  expect(result.current.isRaised).toBe(true)

  act(() => {
    vi.advanceTimersByTime(MILLISECONDS)
  })

  expect(result.current.isRaised).toBe(false)
})

it("lowers the flag at once when asked", () => {
  const { result } = renderFlag()

  act(() => {
    result.current.raise()
  })
  act(() => {
    result.current.lower()
  })

  expect(result.current.isRaised).toBe(false)
})

it("keeps the flag up for the whole time again when raised again", () => {
  const { result } = renderFlag()

  act(() => {
    result.current.raise()
  })
  act(() => {
    vi.advanceTimersByTime(MILLISECONDS / 2)
  })
  act(() => {
    result.current.raise()
  })
  act(() => {
    vi.advanceTimersByTime(MILLISECONDS / 2)
  })

  expect(result.current.isRaised).toBe(true)

  act(() => {
    vi.advanceTimersByTime(MILLISECONDS / 2)
  })

  expect(result.current.isRaised).toBe(false)
})

it("leaves no timer behind once lowered or unmounted", () => {
  const { result, unmount } = renderFlag()

  act(() => {
    result.current.raise()
  })
  act(() => {
    result.current.lower()
  })

  expect(vi.getTimerCount()).toBe(0)

  act(() => {
    result.current.raise()
  })
  unmount()

  expect(vi.getTimerCount()).toBe(0)
})
