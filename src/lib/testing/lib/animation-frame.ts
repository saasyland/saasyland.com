import { act } from "react"

import { type Mock, vi } from "vite-plus/test"

const waiting = new Map<number, FrameRequestCallback>()

export const requestFrame: Mock<typeof requestAnimationFrame> = vi.fn<typeof requestAnimationFrame>((paint) => {
  const handle = requestFrame.mock.calls.length
  waiting.set(handle, paint)

  return handle
})

export const stubAnimationFrame = (): void => {
  waiting.clear()
  vi.stubGlobal("requestAnimationFrame", requestFrame)
  vi.stubGlobal("cancelAnimationFrame", (handle: number) => {
    waiting.delete(handle)
  })
}

export const paintFrame = (): void => {
  const due = [...waiting.values()]
  waiting.clear()

  act(() => {
    for (const paint of due) {
      paint(performance.now())
    }
  })
}
