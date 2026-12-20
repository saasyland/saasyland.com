import { afterEach, describe, expect, it } from "vite-plus/test"

import { revealSelectedTab } from "~/src/lib/reveal-selected-tab"

const LIST_RIGHT = 320
const TAB_RIGHT_OUTSIDE = 400
const TAB_RIGHT_INSIDE = 200
const HIDDEN_WIDTH = 80

const placeRightEdge = ({ element, right }: { readonly element: Element; readonly right: number }): void => {
  Object.defineProperty(element, "getBoundingClientRect", { value: () => DOMRect.fromRect({ width: right }) })
}

const renderTab = ({ right, selected }: { readonly right: number; readonly selected: boolean }) => {
  document.body.innerHTML = `<div role="tablist"><a role="tab" aria-selected="${String(selected)}">Profile</a></div>`
  const list = document.querySelector("[role=tablist]")

  const tab = document.querySelector("[role=tab]")
  if (!(list instanceof HTMLElement) || !(tab instanceof HTMLElement)) {
    throw new TypeError("The tabs did not render")
  }

  placeRightEdge({ element: list, right: LIST_RIGHT })
  placeRightEdge({ element: tab, right })

  return { list, tab }
}

afterEach(() => {
  document.body.replaceChildren()
})

describe("revealSelectedTab", () => {
  it("scrolls the list by the part of the selected tab that its right edge hides", () => {
    const { list, tab } = renderTab({ right: TAB_RIGHT_OUTSIDE, selected: true })

    revealSelectedTab(tab)

    expect(list.scrollLeft).toBe(HIDDEN_WIDTH)
  })

  it("leaves the list where it is when the selected tab is in view", () => {
    const { list, tab } = renderTab({ right: TAB_RIGHT_INSIDE, selected: true })

    revealSelectedTab(tab)

    expect(list.scrollLeft).toBe(0)
  })

  it("does nothing for a tab that is not selected, has no list or is being removed", () => {
    const { list, tab } = renderTab({ right: TAB_RIGHT_OUTSIDE, selected: false })
    const detached = document.createElement("div")
    detached.setAttribute("aria-selected", "true")

    revealSelectedTab(tab)
    revealSelectedTab(detached)
    revealSelectedTab(null)

    expect(list.scrollLeft).toBe(0)
  })
})
