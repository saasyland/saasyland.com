import { act } from "react"

import { vi } from "vite-plus/test"

type Size = Pick<DOMRectReadOnly, "height" | "width">

type Report = (entries: readonly { readonly contentRect: Partial<Size> }[]) => void

const observers = new Set<FakeResizeObserver>()

export const resizeObserver = {
  disconnect: vi.fn<() => void>(),
  observe: vi.fn<(element: Element) => void>(),
}

export class FakeResizeObserver {
  public readonly report: Report
  public readonly targets = new Set<Element>()

  public constructor(report: Report) {
    this.report = report
    observers.add(this)
  }

  public disconnect(): void {
    observers.delete(this)
    resizeObserver.disconnect()
  }

  public observe(element: Element): void {
    this.targets.add(element)
    resizeObserver.observe(element)
  }

  public unobserve(element: Element): void {
    this.targets.delete(element)
  }
}

export const reportSizes = ({ sizes, target }: { readonly sizes: readonly Partial<Size>[]; readonly target: Element }): void => {
  act(() => {
    for (const { report, targets } of observers) {
      if (targets.has(target)) {
        report(sizes.map((contentRect) => ({ contentRect })))
      }
    }
  })
}
