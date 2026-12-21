import { noop } from "@tanstack/react-query"
import { vi } from "vite-plus/test"

class IdleObserver {
  public readonly disconnect = noop
  public readonly observe = noop
  public readonly unobserve = noop
}

export const stubIdleObservers = (): void => {
  vi.stubGlobal("IntersectionObserver", IdleObserver)
  vi.stubGlobal("ResizeObserver", IdleObserver)
}
