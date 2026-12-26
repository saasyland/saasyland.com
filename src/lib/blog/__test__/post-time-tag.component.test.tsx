import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { postTimeTag } from "~/src/lib/blog/post-time-tag"

describe("postTimeTag", () => {
  it("puts the text in a time element with the machine-readable date and the given class", () => {
    const time = postTimeTag({ className: "tabular-nums", value: new Date("2026-12-19T08:30:00Z") })
    render(time("December 19, 2026"))

    const date = screen.getByText("December 19, 2026")

    expect(date.tagName).toBe("TIME")
    expect(date).toHaveClass("tabular-nums")
    expect(date).toHaveAttribute("datetime", "2026-12-19T08:30:00.000Z")
  })
})
