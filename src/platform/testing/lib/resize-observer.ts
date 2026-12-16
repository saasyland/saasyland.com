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
    class SizedResizeObserver {
      readonly disconnect = vi.fn<() => void>()

      readonly observe = vi.fn<(target: Element) => void>(() => {
        this.#report([{ contentRect }])
      })

      readonly #report: ResizeReport

      constructor(report: ResizeReport) {
        this.#report = report
      }
    },
  )
}
