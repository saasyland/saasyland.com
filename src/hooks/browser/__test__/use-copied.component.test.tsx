import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { useCopied } from "~/src/hooks/browser/use-copied"

import { passTime } from "~/src/lib/testing/lib/clock"

const CONFIRMATION_MS = 2000

beforeEach(() => {
  vi.useFakeTimers()
})

describe(useCopied, () => {
  it("shows the confirmation and hides it again after two seconds", async () => {
    const { result } = renderHook(() => useCopied())

    expect(result.current.hasCopied).toBe(false)

    act(() => {
      result.current.showCopied()
    })

    expect(result.current.hasCopied).toBe(true)

    await passTime(CONFIRMATION_MS)

    expect(result.current.hasCopied).toBe(false)
  })

  it("hides the confirmation at once when asked", () => {
    const { result } = renderHook(() => useCopied())

    act(() => {
      result.current.showCopied()
    })
    act(() => {
      result.current.hideCopied()
    })

    expect(result.current.hasCopied).toBe(false)
  })

  it("shows the confirmation for the whole time again after a second copy", async () => {
    const { result } = renderHook(() => useCopied())

    act(() => {
      result.current.showCopied()
    })
    await passTime(CONFIRMATION_MS / 2)
    act(() => {
      result.current.showCopied()
    })
    await passTime(CONFIRMATION_MS / 2)

    expect(result.current.hasCopied).toBe(true)

    await passTime(CONFIRMATION_MS / 2)

    expect(result.current.hasCopied).toBe(false)
  })

  it("leaves no timer behind once hidden or unmounted", () => {
    const { result, unmount } = renderHook(() => useCopied())

    act(() => {
      result.current.showCopied()
    })
    act(() => {
      result.current.hideCopied()
    })

    expect(vi.getTimerCount()).toBe(0)

    act(() => {
      result.current.showCopied()
    })
    unmount()

    expect(vi.getTimerCount()).toBe(0)
  })
})
