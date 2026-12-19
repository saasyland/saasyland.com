import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { BLOG_ARCHIVE } from "~/src/data/blog"

import { revealArchive } from "~/src/lib/reveal-archive"

const HEADER_HEIGHT = 64
const SECTION_MARGIN = 16
const RESTING_TOP = HEADER_HEIGHT + SECTION_MARGIN

const placeArchive = (top: number) => {
  const scrollIntoView = vi.fn<(options?: boolean | ScrollIntoViewOptions) => void>()
  const archive = document.createElement("section")
  archive.id = BLOG_ARCHIVE.SECTION_ID
  archive.style.scrollMarginTop = `${String(SECTION_MARGIN)}px`
  archive.getBoundingClientRect = () => new DOMRect(0, top, 0, 0)
  archive.scrollIntoView = scrollIntoView
  document.documentElement.style.scrollPaddingTop = `${String(HEADER_HEIGHT)}px`
  document.body.replaceChildren(archive)

  return scrollIntoView
}

afterEach(() => {
  document.body.replaceChildren()
  document.documentElement.removeAttribute("style")
})

describe("revealArchive", () => {
  it.each([
    { position: "behind the header", top: RESTING_TOP - 1 },
    { position: "below the upper half of the window", top: window.innerHeight / 2 + 1 },
  ])("scrolls the archive to its start when its heading is $position", ({ top }) => {
    const scrollIntoView = placeArchive(top)

    revealArchive()

    expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: "start" })
  })

  it.each([
    { position: "just below the header", top: RESTING_TOP },
    { position: "at the middle of the window", top: window.innerHeight / 2 },
  ])("leaves the page where it is when the heading is $position", ({ top }) => {
    const scrollIntoView = placeArchive(top)

    revealArchive()

    expect(scrollIntoView).not.toHaveBeenCalled()
  })

  it("does nothing on a page without the archive", () => {
    expect(revealArchive).not.toThrow()
  })
})
