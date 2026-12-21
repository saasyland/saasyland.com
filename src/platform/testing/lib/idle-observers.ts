import { noop } from "@tanstack/react-query"
import { vi } from "vite-plus/test"

class IdleObserver {
  readonly disconnect = noop
  readonly observe = noop
  readonly unobserve = noop
}

export const stubIdleObservers = (): void => {
  vi.stubGlobal("IntersectionObserver", IdleObserver)
  vi.stubGlobal("ResizeObserver", IdleObserver)
}
