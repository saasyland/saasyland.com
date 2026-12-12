import { vi } from "vite-plus/test"

interface ElementSize {
  readonly height: number
  readonly width: number
}

type ResizeReport = (entries: readonly { readonly contentRect: ElementSize }[]) => void

export const reportElementSize = (contentRect: ElementSize): void => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(contentRect.width)
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(contentRect.height)
  vi.stubGlobal(
    "ResizeObserver",
    vi.fn(function resizeObserver(this: Pick<ResizeObserver, "disconnect" | "observe">, report: ResizeReport) {
      this.disconnect = vi.fn<() => void>()
      this.observe = vi.fn<(target: Element) => void>(() => {
        report([{ contentRect }])
      })
    }),
  )
}
