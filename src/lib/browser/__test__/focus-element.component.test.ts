import { afterEach, describe, expect, it } from "vite-plus/test"

import { focusElement } from "~/src/lib/browser/focus-element"

afterEach(() => {
  document.body.replaceChildren()
})

describe(focusElement, () => {
  it("moves the focus to the element React attaches and leaves it alone when React detaches it", () => {
    const heading = document.createElement("h3")
    heading.tabIndex = -1
    document.body.replaceChildren(heading)

    focusElement(heading)

    expect(heading).toHaveFocus()

    focusElement(null)

    expect(heading).toHaveFocus()
  })
})
