export interface TagGrammar {
  readonly attribute: RegExp
  readonly opening: RegExp
}

export interface JsxTag {
  readonly attributes: string
  readonly end: number
  readonly index: number
  readonly opening: string
}

const NOT_FOUND = -1
const TAG_START = "<"
const TAG_END = ">"
const BRACE_OPEN = "{"
const BRACE_CLOSE = "}"
const MAX_BRACE_DEPTH = 2
const TAG_CLOSE = /\s*\/?>/uy
const LOOSE_OPENING = /<\/?[A-Za-z]/uy

const endAt = (pattern: RegExp, text: string, index: number): number => {
  pattern.lastIndex = index

  return pattern.test(text) ? pattern.lastIndex : NOT_FOUND
}

const tagAt = (text: string, index: number, { attribute, opening }: TagGrammar): JsxTag[] => {
  const attributesStart = endAt(opening, text, index)

  if (attributesStart === NOT_FOUND) {
    return []
  }

  let attributesEnd = attributesStart

  for (let next = endAt(attribute, text, attributesEnd); next !== NOT_FOUND; next = endAt(attribute, text, attributesEnd)) {
    attributesEnd = next
  }

  const end = endAt(TAG_CLOSE, text, attributesEnd)

  if (end === NOT_FOUND) {
    return []
  }

  return [{ attributes: text.slice(attributesStart, attributesEnd), end, index, opening: text.slice(index, attributesStart) }]
}

export const jsxTags = (text: string, grammar: TagGrammar): JsxTag[] => {
  const tags: JsxTag[] = []
  let index = text.indexOf(TAG_START)

  while (index !== NOT_FOUND) {
    const found = tagAt(text, index, grammar)
    tags.push(...found)
    index = text.indexOf(TAG_START, found.at(0)?.end ?? index + 1)
  }

  return tags
}

export const replaceJsxTags = (text: string, grammar: TagGrammar, replace: (tag: string) => string): string => {
  let replaced = text

  for (const { end, index } of jsxTags(text, grammar).toReversed()) {
    replaced = `${replaced.slice(0, index)}${replace(text.slice(index, end))}${replaced.slice(end)}`
  }

  return replaced
}

const looseTagEnd = (text: string, index: number): number => {
  let depth = 0

  for (let position = endAt(LOOSE_OPENING, text, index); position !== NOT_FOUND && position < text.length; position += 1) {
    const character = text.charAt(position)

    if (depth === 0 && character === TAG_END) {
      return position + 1
    }

    if (
      (depth === 0 && (character === TAG_START || character === BRACE_CLOSE)) ||
      (depth === MAX_BRACE_DEPTH && character === BRACE_OPEN)
    ) {
      return NOT_FOUND
    }

    if (character === BRACE_OPEN) {
      depth += 1
    }

    if (character === BRACE_CLOSE) {
      depth -= 1
    }
  }

  return NOT_FOUND
}

export const textOutsideJsxTags = (text: string): string[] => {
  const pieces: string[] = []
  let start = 0
  let index = text.indexOf(TAG_START)

  while (index !== NOT_FOUND) {
    const end = looseTagEnd(text, index)

    if (end === NOT_FOUND) {
      index = text.indexOf(TAG_START, index + 1)
    } else {
      pieces.push(text.slice(start, index))
      start = end
      index = text.indexOf(TAG_START, end)
    }
  }

  return [...pieces, text.slice(start)]
}
