import { noop } from "@tanstack/react-query"
import { fireEvent } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test"

import { stubMatchMedia } from "~/src/platform/testing/lib/match-media"

import { trackReading } from "~/src/lib/reading-tracker"

const ITEMS = [{ url: "#start" }, { url: "#end" }] as const
const HEADING_TOPS = { end: 4000, start: 1000 } as const

const frames: FrameRequestCallback[] = []
const measured: (() => void)[] = []

const flushFrames = (): void => {
  for (const frame of frames.splice(0)) {
    frame(0)
  }
}

const scrollPage = (top: number): void => {
  vi.stubGlobal("scrollY", top)
  fireEvent.scroll(globalThis.window)
  flushFrames()
}

const renderHeading = ({ id, top }: { readonly id: string; readonly top: number }): HTMLElement => {
  const heading = document.createElement("h2")
  heading.id = id
  vi.spyOn(heading, "getBoundingClientRect").mockImplementation(() => new DOMRect(0, top - globalThis.scrollY, 600, 30))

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
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback))
  vi.stubGlobal("cancelAnimationFrame", noop)
  stubMatchMedia(() => false)
  vi.stubGlobal(
    "ResizeObserver",
    class {
      public readonly disconnect = noop
      public readonly observe = noop

      public constructor(callback: () => void) {
        measured.push(callback)
      }
    },
  )
})

afterEach(() => {
  frames.length = 0
  measured.length = 0
  document.body.replaceChildren()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it("reports the address of the section the reader is in, and none above the first heading, until it is stopped", () => {
  const onSection = vi.fn<(url: string) => void>()
  const stop = trackReading({ items: ITEMS, list: renderList(), onSection })
  for (const measure of measured) {
    measure()
  }

  flushFrames()
  scrollPage(1200)
  scrollPage(1300)
  scrollPage(4000)

  expect(onSection.mock.calls).toStrictEqual([[""], ["#start"], ["#end"]])

  stop()
  scrollPage(1200)

  expect(onSection).toHaveBeenCalledTimes(3)
})
