import type { Locator } from "@playwright/test"

import { boxOf } from "~/e2e/fixtures/box"
import { expect } from "~/e2e/fixtures/test"

interface Point {
  readonly x: number
  readonly y: number
}

const centreInScroller = async ({ source, target }: { readonly source: Locator; readonly target: Locator }): Promise<void> => {
  const [first, second] = await Promise.all([boxOf(source), boxOf(target)])

  const middle = (Math.min(first.y, second.y) + Math.max(first.y + first.height, second.y + second.height)) / 2
  await source.evaluate((element, centre) => {
    const scroller = element.closest("[data-page-scroller]")
    if (scroller) {
      const { height, top } = scroller.getBoundingClientRect()
      scroller.scrollBy({ behavior: "instant", top: centre - (top + height / 2) })

      return
    }

    throw new Error("A drag needs its rows inside the page's scroller")
  }, middle)
}

export const dragOnto = async ({
  dragPoints: { from, to },
  source,
  target,
}: {
  readonly dragPoints: {
    readonly from: Point
    readonly to: Point
  }
  readonly source: Locator
  readonly target: Locator
}): Promise<void> => {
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
