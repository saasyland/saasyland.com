import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { ToggleGroup, ToggleGroupItem } from "~/src/presentation/components/shadcn/toggle-group"

const JOINED_ITEM_CLASS = "group-data-[spacing=0]/toggle-group:rounded-none"
const SPACING_ZERO_VARIANT = "data-[spacing=0]"

describe(ToggleGroup, () => {
  it("gives the items of a spaced group none of the classes that only a joined group applies", () => {
    render(
      <ToggleGroup aria-label="Spaced">
        <ToggleGroupItem id="first">First</ToggleGroupItem>
      </ToggleGroup>,
    )

    expect(screen.getByRole("radio", { name: "First" }).className).not.toContain(SPACING_ZERO_VARIANT)
  })

  it("joins the items of a group without spacing", () => {
    render(
      <ToggleGroup aria-label="Joined" spacing={0}>
        <ToggleGroupItem id="first">First</ToggleGroupItem>
      </ToggleGroup>,
    )

    expect(screen.getByRole("radio", { name: "First" })).toHaveClass(JOINED_ITEM_CLASS)
  })
})
