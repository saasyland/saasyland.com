import { describe, expect, it } from "vite-plus/test"

import { RICH_TEXT_CODE_MARK } from "~/src/modules/_core/constants/text"

import { locateParts, parseRichText, textParagraphs } from "~/src/lib/text/rich-text"

const code = (text: string): string => `${RICH_TEXT_CODE_MARK}${text}${RICH_TEXT_CODE_MARK}`

describe("parseRichText", () => {
  it("splits paragraphs on blank lines, drops empty ones and keeps where each starts", () => {
    expect(parseRichText("First line\nstill first.\n\n  \n\nSecond.\n\n")).toStrictEqual([
      { offset: 0, segments: [{ code: false, offset: 0, text: "First line\nstill first." }] },
      { offset: 29, segments: [{ code: false, offset: 0, text: "Second." }] },
    ])
  })

  it("marks code between backticks, keeps an unmatched backtick as text and keeps where each segment starts", () => {
    expect(parseRichText(`Run ${code("bun run dev")}, then ${code("bun run check")}.`)).toStrictEqual([
      {
        offset: 0,
        segments: [
          { code: false, offset: 0, text: "Run " },
          { code: true, offset: 5, text: "bun run dev" },
          { code: false, offset: 17, text: ", then " },
          { code: true, offset: 25, text: "bun run check" },
          { code: false, offset: 39, text: "." },
        ],
      },
    ])
    expect(parseRichText(`${code("init")} and a stray ${RICH_TEXT_CODE_MARK} mark`)).toStrictEqual([
      {
        offset: 0,
        segments: [
          { code: true, offset: 1, text: "init" },
          { code: false, offset: 6, text: ` and a stray ${RICH_TEXT_CODE_MARK} mark` },
        ],
      },
    ])
  })

  it("returns nothing for empty text", () => {
    expect(parseRichText("   ")).toStrictEqual([])
  })
})

describe("textParagraphs", () => {
  it("keeps each trimmed paragraph with the offset it starts at", () => {
    expect(textParagraphs("  One\n\n\n  Two  ")).toStrictEqual([
      { offset: 2, text: "One" },
      { offset: 10, text: "Two" },
    ])
  })
})

describe("locateParts", () => {
  it("finds repeated parts in order", () => {
    expect(locateParts({ parts: ["a", "-", "a", "-", "a"], source: "a-a-a" }).map(({ offset }) => offset)).toStrictEqual([0, 1, 2, 3, 4])
  })
})
