import { RICH_TEXT_CODE_MARK } from "~/src/modules/_core/constants/text"

const PARAGRAPH_BREAK = /\n\s*\n/u
const CODE_SPAN = new RegExp(`${RICH_TEXT_CODE_MARK}([^${RICH_TEXT_CODE_MARK}]+)${RICH_TEXT_CODE_MARK}`, "u")
const EVEN = 2

export interface TextPart {
  readonly offset: number
  readonly text: string
}

export interface RichTextSegment extends TextPart {
  readonly code: boolean
}

export interface RichTextParagraph {
  readonly offset: number
  readonly segments: readonly RichTextSegment[]
}

export const locateParts = ({ parts, source }: { readonly parts: readonly string[]; readonly source: string }): TextPart[] => {
  const located: TextPart[] = []
  let cursor = 0
  for (const text of parts) {
    const offset = source.indexOf(text, cursor)
    located.push({ offset, text })
    cursor = offset + text.length
  }

  return located
}

export const textParagraphs = (text: string): TextPart[] =>
  locateParts({
    parts: text
      .split(PARAGRAPH_BREAK)
      .map((paragraph) => paragraph.trim())
      .filter((paragraph) => paragraph.length > 0),
    source: text,
  })

const segmentsOf = (paragraph: string): RichTextSegment[] =>
  locateParts({ parts: paragraph.split(CODE_SPAN), source: paragraph })
    .map((part, index) => ({ code: index % EVEN === 1, offset: part.offset, text: part.text }))
    .filter(({ text }) => text.length > 0)

export const parseRichText = (text: string): RichTextParagraph[] =>
  textParagraphs(text).map((paragraph) => ({ offset: paragraph.offset, segments: segmentsOf(paragraph.text) }))
