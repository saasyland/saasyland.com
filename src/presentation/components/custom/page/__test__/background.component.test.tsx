import { render } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { Background } from "~/src/presentation/components/custom/page/background"

describe(Background, () => {
  it("draws the grid behind the page, hidden from assistive technology, with the classes it is given", () => {
    const { container } = render(<Background className="z-[-1]" data-testid="grid" />)
    const grid = container.firstElementChild

    expect(container.childElementCount).toBe(1)
    expect(grid).toHaveClass("field-taper", "fixed", "inset-0", "bg-size-[56px_56px]", "z-[-1]")
    expect(grid).toHaveAttribute("aria-hidden", "true")
    expect(grid).toHaveAttribute("data-testid", "grid")
  })
})
