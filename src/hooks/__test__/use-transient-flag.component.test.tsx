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

it("raises the flag and lowers it again after the given time", () => {
  const { result } = renderHook(() => useTransientFlag(MILLISECONDS))

  expect(result.current[0]).toBe(false)

  act(() => {
    result.current[1]()
  })

  expect(result.current[0]).toBe(true)

  act(() => {
    vi.advanceTimersByTime(MILLISECONDS)
  })

  expect(result.current[0]).toBe(false)
})

it("lowers the flag at once when asked", () => {
  const { result } = renderHook(() => useTransientFlag(MILLISECONDS))

  act(() => {
    result.current[1]()
  })
  act(() => {
    result.current[2]()
  })

  expect(result.current[0]).toBe(false)
})

it("keeps the flag up for the whole time again when raised again", () => {
  const { result } = renderHook(() => useTransientFlag(MILLISECONDS))

  act(() => {
    result.current[1]()
  })
  act(() => {
    vi.advanceTimersByTime(MILLISECONDS / 2)
  })
  act(() => {
    result.current[1]()
  })
  act(() => {
    vi.advanceTimersByTime(MILLISECONDS / 2)
  })

  expect(result.current[0]).toBe(true)

  act(() => {
    vi.advanceTimersByTime(MILLISECONDS / 2)
  })

  expect(result.current[0]).toBe(false)
})

it("leaves no timer behind once lowered or unmounted", () => {
  const { result, unmount } = renderHook(() => useTransientFlag(MILLISECONDS))

  act(() => {
    result.current[1]()
  })
  act(() => {
    result.current[2]()
  })

  expect(vi.getTimerCount()).toBe(0)

  act(() => {
    result.current[1]()
  })
  unmount()

  expect(vi.getTimerCount()).toBe(0)
})
