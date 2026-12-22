import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { focusLeft, hidePopoverWhenFocusLeaves } from "~/src/lib/focus"

const hidePopover = vi.fn<() => void>()

const renderGroup = () => {
  const left: boolean[] = []

  render(
    <>
      <div
        data-testid="group"
        onBlur={(event) => {
          left.push(focusLeft(event))
          hidePopoverWhenFocusLeaves(event)
        }}
      >
        <button type="button">Inside</button>
        <ul data-testid="popover" popover="auto" />
      </div>
      <button type="button">Outside</button>
    </>,
  )

  return {
    inside: screen.getByRole("button", { name: "Inside" }),
    left,
    outside: screen.getByRole("button", { name: "Outside" }),
    popover: screen.getByTestId("popover"),
  }
}

describe("focus", () => {
  beforeEach(() => {
    HTMLElement.prototype.hidePopover = hidePopover
  })

  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "hidePopover")
    hidePopover.mockReset()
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

    const [hiddenPopover] = hidePopover.mock.contexts

    expect(hiddenPopover).toBe(group.popover)
  })
})
