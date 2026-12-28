import { describe, expect, it } from "vite-plus/test"

import type { TableOfContents } from "~/src/modules/_core/types/table-of-contents"

import { readingFrame } from "~/src/lib/docs/table-of-contents"

const LAYOUT: TableOfContents["layout"] = {
  glide: 300,
  line: 100,
  sections: [
    { entry: { height: 20, top: 0 }, heading: 1000, url: "#start" },
    { entry: { height: 40, top: 20 }, heading: 2000, url: "#detail" },
    { entry: { height: 20, top: 60 }, heading: 2400, url: "#wrap-up" },
  ],
}

describe(readingFrame, () => {
  it("marks no section and draws no thumb at the top of the page, before the first heading comes into view", () => {
    expect(readingFrame({ glides: true, readingLayout: LAYOUT, scroll: 0 })).toStrictEqual({ active: -1, thumb: { height: 0, top: 0 } })
  })

  it("grows the thumb into the first entry while the first heading rises to the reading line", () => {
    expect(readingFrame({ glides: true, readingLayout: LAYOUT, scroll: 750 })).toStrictEqual({ active: -1, thumb: { height: 10, top: 0 } })
  })

  it("rests the thumb on the section's entry until the next heading comes into view", () => {
    expect(readingFrame({ glides: true, readingLayout: LAYOUT, scroll: 1200 })).toStrictEqual({ active: 0, thumb: { height: 20, top: 0 } })
  })

  it("glides and resizes the thumb toward the next entry as the next heading rises to the reading line", () => {
    expect(readingFrame({ glides: true, readingLayout: LAYOUT, scroll: 1750 })).toStrictEqual({ active: 0, thumb: { height: 30, top: 10 } })
  })

  it("starts the glide at the section's own heading when the section is shorter than the glide", () => {
    expect(readingFrame({ glides: true, readingLayout: LAYOUT, scroll: 2000 })).toStrictEqual({ active: 1, thumb: { height: 40, top: 20 } })
    expect(readingFrame({ glides: true, readingLayout: LAYOUT, scroll: 2150 })).toStrictEqual({ active: 1, thumb: { height: 30, top: 40 } })
  })

  it("keeps the last section current with the thumb on its entry once its heading passes the reading line", () => {
    expect(readingFrame({ glides: true, readingLayout: LAYOUT, scroll: 5000 })).toStrictEqual({ active: 2, thumb: { height: 20, top: 60 } })
  })

  it("keeps the thumb on the current entry without gliding when motion is reduced", () => {
    expect(readingFrame({ glides: false, readingLayout: LAYOUT, scroll: 1750 })).toStrictEqual({ active: 0, thumb: { height: 20, top: 0 } })
    expect(readingFrame({ glides: false, readingLayout: LAYOUT, scroll: 750 })).toStrictEqual({ active: -1, thumb: { height: 0, top: 0 } })
  })

  it("draws nothing for a page without headings", () => {
    expect(readingFrame({ glides: true, readingLayout: { glide: 300, line: 100, sections: [] }, scroll: 400 })).toStrictEqual({
      active: -1,
      thumb: { height: 0, top: 0 },
    })
  })
})
