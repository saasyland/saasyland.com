import type { FocusEvent } from "react"

export const focusLeft = ({ currentTarget, relatedTarget }: FocusEvent<HTMLElement>): boolean =>
  !(relatedTarget instanceof Node && currentTarget.contains(relatedTarget))

export const hidePopoverWhenFocusLeaves = (event: FocusEvent<HTMLElement>): void => {
  const popover = event.currentTarget.querySelector("[popover]")

  if (popover instanceof HTMLElement && focusLeft(event)) {
    popover.hidePopover()
  }
}
