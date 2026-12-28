import { fireEvent } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { trackReading } from "~/src/lib/blog/reading-tracker"
import { paintFrame, stubAnimationFrame } from "~/src/lib/testing/lib/animation-frame"
import { stubMatchMedia } from "~/src/lib/testing/lib/match-media"
import { reportSizes } from "~/src/lib/testing/lib/resize-observer"

const ITEMS = [{ url: "#start" }, { url: "#end" }] as const
const HEADING_TOPS = { end: 4000, start: 1000 } as const

const scrollPage = (top: number): void => {
  vi.stubGlobal("scrollY", top)
  fireEvent.scroll(globalThis.window)
  paintFrame()
}

const renderHeading = ({ id, top }: { readonly id: string; readonly top: number }): HTMLElement => {
  const boxOnScreen = (): DOMRect => new DOMRect(0, top - globalThis.scrollY, 600, 30)
  const heading = document.createElement("h2")
  heading.id = id
  vi.spyOn(heading, "getBoundingClientRect").mockImplementation(boxOnScreen)

  return heading
}

const renderAnchor = ({ url }: { readonly url: string }): HTMLAnchorElement => {
  const anchor = document.createElement("a")
  anchor.href = url

  return anchor
}

const renderList = (): HTMLElement => {
  const list = document.createElement("div")
  list.replaceChildren(...ITEMS.map((item) => renderAnchor(item)))
  document.body.replaceChildren(list, ...Object.entries(HEADING_TOPS).map(([id, top]) => renderHeading({ id, top })))

  return list
}

beforeEach(() => {
  vi.stubGlobal("scrollY", 0)
  stubAnimationFrame()
  stubMatchMedia(() => false)
})

afterEach(() => {
  document.body.replaceChildren()
})

describe(trackReading, () => {
  it("reports the address of the section the reader is in, and none above the first heading, until it is stopped", () => {
    const onSection = vi.fn<(url: string) => void>()
    const list = renderList()
    const stop = trackReading({ items: ITEMS, list, onSection })
    reportSizes({ sizes: [], target: list })
    paintFrame()
    scrollPage(1200)
    scrollPage(1300)
    scrollPage(4000)

    expect(onSection.mock.calls).toStrictEqual([[""], ["#start"], ["#end"]])

    stop()
    scrollPage(1200)

    expect(onSection).toHaveBeenCalledTimes(3)
  })
})
