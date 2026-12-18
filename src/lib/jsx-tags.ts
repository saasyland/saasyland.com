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

const endAt = ({ index, pattern, text }: { readonly index: number; readonly pattern: RegExp; readonly text: string }): number => {
  pattern.lastIndex = index

  return pattern.test(text) ? pattern.lastIndex : NOT_FOUND
}

const tagAt = ({
  index,
  tagGrammar: { attribute, opening },
  text,
}: {
  readonly index: number
  readonly tagGrammar: TagGrammar
  readonly text: string
}): JsxTag[] => {
  const attributesStart = endAt({ index, pattern: opening, text })

  if (attributesStart === NOT_FOUND) {
    return []
  }

  let attributesEnd = attributesStart

  for (
    let next = endAt({ index: attributesEnd, pattern: attribute, text });
    next !== NOT_FOUND;
    next = endAt({ index: attributesEnd, pattern: attribute, text })
  ) {
    attributesEnd = next
  }

  const end = endAt({ index: attributesEnd, pattern: TAG_CLOSE, text })

  if (end === NOT_FOUND) {
    return []
  }

  return [{ attributes: text.slice(attributesStart, attributesEnd), end, index, opening: text.slice(index, attributesStart) }]
}

export const jsxTags = ({ grammar, text }: { readonly grammar: TagGrammar; readonly text: string }): JsxTag[] => {
  const tags: JsxTag[] = []
  let index = text.indexOf(TAG_START)

  while (index !== NOT_FOUND) {
    const found = tagAt({ index, tagGrammar: grammar, text })
    tags.push(...found)
    index = text.indexOf(TAG_START, found.at(0)?.end ?? index + 1)
  }

  return tags
}

export const replaceJsxTags = ({
  grammar,
  replace,
  text,
}: {
  readonly grammar: TagGrammar
  readonly replace: (tag: string) => string
  readonly text: string
}): string => {
  let replaced = text

  for (const { end, index } of jsxTags({ grammar, text }).toReversed()) {
    replaced = `${replaced.slice(0, index)}${replace(text.slice(index, end))}${replaced.slice(end)}`
  }

  return replaced
}

const looseTagEnd = ({ index, text }: { readonly index: number; readonly text: string }): number => {
  let depth = 0

  for (let position = endAt({ index, pattern: LOOSE_OPENING, text }); position !== NOT_FOUND && position < text.length; position += 1) {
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
    const end = looseTagEnd({ index, text })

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
