import { act } from "react"

import { type Mock, vi } from "vite-plus/test"

const waiting = new Map<number, IdleRequestCallback>()

export const requestIdle: Mock<typeof requestIdleCallback> = vi.fn<typeof requestIdleCallback>((run) => {
  const handle = requestIdle.mock.calls.length
  waiting.set(handle, run)

  return handle
})

export const cancelIdle = vi.fn<(handle: number) => void>((handle) => {
  waiting.delete(handle)
})

export const stubIdleCallback = (): void => {
  waiting.clear()
  vi.stubGlobal("requestIdleCallback", requestIdle)
  vi.stubGlobal("cancelIdleCallback", cancelIdle)
}

export const becomeIdle = (): void => {
  const due = [...waiting.values()]
  waiting.clear()

  act(() => {
    for (const run of due) {
      run({ didTimeout: false, timeRemaining: () => 0 })
    }
  })
}
