import { vi } from "vite-plus/test"

import { FakeResizeObserver } from "~/src/lib/testing/lib/resize-observer"

const size = { height: 0, width: 0 }

class ElementSizeObserver extends FakeResizeObserver {
  public override observe(element: Element): void {
    super.observe(element)
    this.report([{ contentRect: size }])
  }
}

export const reportElementSize = ({ height, width }: typeof size): void => {
  Object.assign(size, { height, width })
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(width)
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(height)
  vi.stubGlobal("ResizeObserver", ElementSizeObserver)
}
