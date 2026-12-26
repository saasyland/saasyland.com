import { afterEach, assert, describe, expect, it } from "vite-plus/test"

import { scrollIntoList } from "~/src/lib/browser/scroll-into-list"

const ITEM_TOP = 480
const LIST_HEIGHT = 300
const THIRD_DOWN_SCROLL_TOP = 380

const listWithItem = (): { readonly item: HTMLLIElement; readonly list: HTMLUListElement } => {
  document.body.innerHTML = "<ul><li>First</li><li>Second</li></ul>"
  const list = document.querySelector("ul")

  const item = document.querySelector("li:last-child")
  assert(list instanceof HTMLUListElement, "The list did not render")
  assert(item instanceof HTMLLIElement, "The list did not render")

  Object.defineProperty(item, "offsetTop", { value: ITEM_TOP })
  Object.defineProperty(list, "clientHeight", { value: LIST_HEIGHT })

  return { item, list }
}

afterEach(() => {
  document.body.replaceChildren()
})

describe("scrollIntoList", () => {
  it("scrolls the list so the item sits a third of the way down it", () => {
    const { item, list } = listWithItem()

    scrollIntoList(item)

    expect(list.scrollTop).toBe(THIRD_DOWN_SCROLL_TOP)
  })

  it("does nothing when React detaches the item, or for an item outside any list", () => {
    const { list } = listWithItem()

    scrollIntoList(null)
    scrollIntoList(document.createElement("li"))

    expect(list.scrollTop).toBe(0)
  })
})
