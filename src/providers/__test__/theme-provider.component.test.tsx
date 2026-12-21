import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"

import { ThemeProvider } from "~/src/providers/theme-provider"

describe("theme provider component", () => {
  it("wraps children with wrksz theme provider", () => {
    render(
      <ThemeProvider>
        <span>child</span>
      </ThemeProvider>,
    )
    const props = present(screen.getByTestId("theme-provider").dataset["props"])

    expect(JSON.parse(props)).toMatchObject({ enableSameDocumentSync: true })
    expect(screen.getByText("child")).toBeInTheDocument()
  })
})
