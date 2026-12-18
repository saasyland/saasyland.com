import type { Locator } from "@playwright/test"

import { expect } from "~/e2e/fixtures/test"

interface Point {
  readonly x: number
  readonly y: number
}

interface DragPoints {
  readonly from: Point
  readonly to: Point
}

const centreInScroller = async ({ source, target }: { readonly source: Locator; readonly target: Locator }): Promise<void> => {
  const [first, second] = await Promise.all([source.boundingBox(), target.boundingBox()])
  if (first === null || second === null) {
    throw new Error("A drag needs both of its rows on the page")
  }
  const middle = (Math.min(first.y, second.y) + Math.max(first.y + first.height, second.y + second.height)) / 2
  await source.evaluate((element, y) => {
    const scroller = element.closest("[data-page-scroller]")
    if (scroller === null) {
      throw new Error("A drag needs its rows inside the page's scroller")
    }
    const { height, top } = scroller.getBoundingClientRect()
    scroller.scrollBy({ behavior: "instant", top: y - (top + height / 2) })
  }, middle)
}

export const dragOnto = async ({ dragPoints: { from, to }, source, target }: { readonly dragPoints: DragPoints; readonly source: Locator; readonly target: Locator }): Promise<void> => {
  const { mouse } = source.page()
  await centreInScroller({ source, target })
  await expect(source).toBeInViewport({ ratio: 1 })
  await expect(target).toBeInViewport({ ratio: 1 })
  await source.hover({ position: from })
  await mouse.down()
  await target.hover({ position: to })
  await target.hover({ position: to })
  await mouse.up()
}
