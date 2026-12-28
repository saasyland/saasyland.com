import { createElement } from "react"

import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { focusLeft, hidePopoverWhenFocusLeaves } from "~/src/lib/browser/focus"

const hidePopover = vi.fn<() => void>()

const renderGroup = () => {
  const left: boolean[] = []

  render([
    createElement(
      "div",
      {
        key: "group",

        onBlur: (event) => {
          left.push(focusLeft(event))
          hidePopoverWhenFocusLeaves(event)
        },
      },
      createElement("button", { type: "button" }, "Inside"),
      createElement("ul", { popover: "auto" }),
    ),
    createElement("button", { key: "outside", type: "button" }, "Outside"),
  ])

  return {
    inside: screen.getByRole("button", { name: "Inside" }),
    left,
    outside: screen.getByRole("button", { name: "Outside" }),
    popover: screen.getByRole("list", { hidden: true }),
  }
}

describe("the focus that leaves a popover", () => {
  beforeEach(() => {
    HTMLElement.prototype.hidePopover = hidePopover
  })

  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "hidePopover")
  })

  it("keeps the popover open while focus moves inside its group", () => {
    const { inside, left, popover } = renderGroup()

    fireEvent.blur(inside, { relatedTarget: popover })

    expect(left).toStrictEqual([false])
    expect(hidePopover).not.toHaveBeenCalled()
  })

  it.each([
    { target: ({ outside }: ReturnType<typeof renderGroup>) => outside, to: "a control outside the group" },
    { target: () => null, to: "nowhere" },
  ])("hides the group's popover when focus moves to $to", ({ target }) => {
    const group = renderGroup()

    fireEvent.blur(group.inside, { relatedTarget: target(group) })

    expect(group.left).toStrictEqual([true])
    expect(hidePopover).toHaveBeenCalledOnce()
    expect(hidePopover.mock.contexts[0]).toBe(group.popover)
  })
})
