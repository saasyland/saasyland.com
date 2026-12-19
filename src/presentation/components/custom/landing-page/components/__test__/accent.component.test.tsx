import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { Accent } from "~/src/presentation/components/custom/landing-page/components/accent"

describe("accent", () => {
  it("strokes each underline with a gradient of its own and passes the caller's attributes to its root", () => {
    const { container } = render(
      <>
        <Accent className="font-semibold" data-testid="first-accent">
          First
        </Accent>
        <Accent>Second</Accent>
      </>,
    )

    const gradients = [...container.querySelectorAll("linearGradient")].map(({ id }) => id)
    const strokes = [...container.querySelectorAll("path")].map((path) => path.getAttribute("stroke"))

    expect(new Set(gradients).size).toBe(2)
    expect(strokes).toStrictEqual(gradients.map((id) => `url(#${id})`))
    expect(screen.getByTestId("first-accent")).toHaveClass("relative", "font-semibold")
    expect(screen.getByTestId("first-accent")).toHaveTextContent("First")
  })
})
