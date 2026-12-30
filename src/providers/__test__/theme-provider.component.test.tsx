import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { ThemeProvider } from "~/src/providers/theme-provider"

describe("theme provider component", () => {
  it("wraps children with wrksz theme provider", () => {
    render(
      <ThemeProvider>
        <span>child</span>
      </ThemeProvider>,
    )

    expect(screen.getByTestId("theme-provider")).toHaveAttribute("data-same-document-sync", "true")
    expect(screen.getByText("child")).toBeInTheDocument()
  })
})
