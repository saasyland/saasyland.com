import { TEXT } from "~/src/modules/_core/constants/text"

const PARAGRAPH_BREAK = /\n\s*\n/u
const CODE_SPAN = new RegExp(`${TEXT.CODE_MARK}([^${TEXT.CODE_MARK}]+)${TEXT.CODE_MARK}`, "u")
const EVEN = 2

interface TextPart {
  readonly offset: number
  readonly text: string
}

interface RichTextSegment extends TextPart {
  readonly code: boolean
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
      .filter(Boolean),
    source: text,
  })

const segmentsOf = (paragraph: string): RichTextSegment[] =>
  locateParts({ parts: paragraph.split(CODE_SPAN), source: paragraph })
    .map((part, index) => ({ code: index % EVEN === 1, offset: part.offset, text: part.text }))
    .filter(({ text }) => Boolean(text))

export const parseRichText = (
  text: string,
): {
  readonly offset: number
  readonly segments: readonly RichTextSegment[]
}[] => textParagraphs(text).map((paragraph) => ({ offset: paragraph.offset, segments: segmentsOf(paragraph.text) }))
