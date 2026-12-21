interface LayoutShiftSource {
  readonly currentRect: DOMRectReadOnly
  readonly node: Node | null
  readonly previousRect: DOMRectReadOnly
}

export interface LayoutShift extends PerformanceEntry {
  readonly sources: readonly LayoutShiftSource[]
}
