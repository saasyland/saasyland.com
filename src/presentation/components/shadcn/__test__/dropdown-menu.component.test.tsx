import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vite-plus/test"

import { Button } from "~/src/presentation/components/shadcn/button"
import { DropdownMenu, DropdownMenuItem, DropdownMenuTrigger } from "~/src/presentation/components/shadcn/dropdown-menu"

describe(DropdownMenu, () => {
  it.each([
    { item: "Edit the name", reason: "the text that it declares", typed: "r" },
    { item: "Delete", reason: "its own text when it declares none", typed: "d" },
  ])("finds an item by typing $reason", async ({ item, typed }) => {
    const user = userEvent.setup()
    render(
      <DropdownMenuTrigger>
        <Button>Actions</Button>
        <DropdownMenu aria-label="Actions">
          <DropdownMenuItem>Archive</DropdownMenuItem>
          <DropdownMenuItem textValue="Rename">Edit the name</DropdownMenuItem>
          <DropdownMenuItem>Delete</DropdownMenuItem>
        </DropdownMenu>
      </DropdownMenuTrigger>,
    )

    await user.click(screen.getByRole("button", { name: "Actions" }))
    await user.keyboard(typed)

    expect(screen.getByRole("menuitem", { name: item })).toHaveFocus()
  })
})
