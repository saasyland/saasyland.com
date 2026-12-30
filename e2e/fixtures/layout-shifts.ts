import type { Page } from "@playwright/test"
import type * as zod from "zod"

import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { paintFrames } from "~/e2e/fixtures/frames"
import { pageRecord } from "~/e2e/fixtures/page-record"

// The browsers' own limit: https://wicg.github.io/layout-instability/#sec-shift-value
const SMALLEST_SHIFT_PX = 3

const SHIFTS_KEY = "__layoutShifts"

interface Place {
  readonly left: number
  readonly shown: boolean
  readonly top: number
}

interface Frame {
  readonly fonts: number
  readonly places: ReadonlyMap<Element, Place>
  readonly scrolled: number
}

interface Move {
  readonly down: number
  readonly downInWindow: number
  readonly element: HTMLElement
  readonly right: number
  readonly shown: boolean
}

const watchPlaces = ({ key, smallest, within }: { readonly key: string; readonly smallest: number; readonly within: string }): void => {
  const shifts: zod.infer<typeof e2eZodSchemas.layoutShifts> = []
  Reflect.set(globalThis, key, shifts)
  let before: Frame = { fonts: 0, places: new Map(), scrolled: 0 }

  const elementsNow = (): HTMLElement[] => [...document.querySelectorAll("body *")].filter((element) => element instanceof HTMLElement)

  const frameNow = (): Frame => {
    const places = new Map<Element, Place>()
    for (const element of elementsNow()) {
      const parent = places.get(element.offsetParent ?? document.body)
      places.set(element, {
        left: element.offsetLeft + (parent?.left ?? 0),
        shown: element.offsetWidth > 0 && element.offsetHeight > 0,
        top: element.offsetTop + (parent?.top ?? 0),
      })
    }

    return { fonts: [...document.fonts].filter(({ status }) => status === "loaded").length, places, scrolled: window.scrollY }
  }

  const movesTo = (now: Frame): Move[] =>
    elementsNow().flatMap((element) => {
      const place = now.places.get(element)

      const previous = before.places.get(element)
      if (place && previous) {
        const down = place.top - previous.top

        return [
          {
            down,
            downInWindow: down - (now.scrolled - before.scrolled),
            element,
            right: now.fonts === before.fonts ? place.left - previous.left : 0,
            shown: place.shown && previous.shown,
          },
        ]
      }

      return []
    })

  const isShift = ({ down, downInWindow, right, shown }: Move): boolean =>
    shown && (Math.abs(right) >= smallest || Math.min(Math.abs(down), Math.abs(downInWindow)) >= smallest)

  const isInWindow = ({ bottom, top }: { readonly bottom: number; readonly top: number }): boolean => bottom > 0 && top < window.innerHeight

  const isSeen = ({ downInWindow, element }: Move): boolean => {
    const { bottom, top } = element.getBoundingClientRect()

    return (
      Boolean(element.closest(within)) &&
      element.checkVisibility({ visibilityProperty: true }) &&
      (isInWindow({ bottom, top }) || isInWindow({ bottom: bottom - downInWindow, top: top - downInWindow }))
    )
  }

  const look = (): void => {
    const now = frameNow()
    const seen = movesTo(now).filter((move) => isShift(move) && isSeen(move))
    shifts.push(
      ...seen.map(({ down, element, right }) => ({ down, element: element.outerHTML.slice(0, 160), right, time: performance.now() })),
    )
    before = now
    requestAnimationFrame(look)
  }

  requestAnimationFrame(look)
}

export const recordLayoutShifts = async ({ page, within = "body" }: { readonly page: Page; readonly within?: string }): Promise<void> => {
  await page.addInitScript(watchPlaces, { key: SHIFTS_KEY, smallest: SMALLEST_SHIFT_PX, within })
}

export const layoutShifts = async (page: Page): Promise<zod.infer<typeof e2eZodSchemas.layoutShifts>> => {
  await paintFrames({ count: 2, page })

  return pageRecord({ key: SHIFTS_KEY, page, schema: e2eZodSchemas.layoutShifts })
}
