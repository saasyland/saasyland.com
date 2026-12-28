import { act } from "react"

import { vi } from "vite-plus/test"

type Report = (entries: readonly Partial<IntersectionObserverEntry>[]) => void

type ReportedEntry = Partial<IntersectionObserverEntry> & Pick<IntersectionObserverEntry, "target">

const observers: FakeIntersectionObserver[] = []

export const intersectionObserver = {
  disconnect: vi.fn<() => void>(),
  observe: vi.fn<(element: Element) => void>(),
  unobserve: vi.fn<(element: Element) => void>(),
}

export class FakeIntersectionObserver {
  public readonly disconnect = intersectionObserver.disconnect
  public readonly options: IntersectionObserverInit | undefined
  public readonly report: Report
  public readonly targets = new Set<Element>()
  public readonly unobserve = intersectionObserver.unobserve

  public constructor(report: Report, options?: IntersectionObserverInit) {
    this.options = options
    this.report = report
    observers.push(this)
  }

  public observe(element: Element): void {
    this.targets.add(element)
    intersectionObserver.observe(element)
  }
}

export const observersOf = (target: Element): readonly FakeIntersectionObserver[] => observers.filter(({ targets }) => targets.has(target))

export const reportIntersection = (entry: ReportedEntry): void => {
  act(() => {
    for (const observer of observersOf(entry.target)) {
      observer.report([entry])
    }
  })
}

export const reportIntersectionAt = ({ top, ...entry }: ReportedEntry & { readonly top: number }): void => {
  reportIntersection({ boundingClientRect: new DOMRect(0, top, 100, 100), rootBounds: new DOMRect(0, 0, 1000, 800), ...entry })
}
