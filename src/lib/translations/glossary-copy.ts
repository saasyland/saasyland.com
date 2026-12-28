import {
  type MessageFormatElement,
  isLiteralElement,
  isPluralElement,
  isSelectElement,
  isTagElement,
  parse,
} from "@formatjs/icu-messageformat-parser"
import { isScalar, parseDocument, visit } from "yaml"

import type { Translations } from "~/src/modules/_core/types/translations"
import { translationsZodSchemas } from "~/src/modules/_core/zod/translations"

import { glossaryMatches } from "~/src/lib/translations/glossary-terms"
import { replaceJsxTags } from "~/src/lib/translations/jsx-tags"

const PROSE_FIELDS = new Set(["answer", "description", "excerpt", "question", "title", "unreleased"])

const FRONTMATTER_OPEN = "---\n"
const FRONTMATTER_CLOSE = "\n---"
const FRONTMATTER = /^---\n[\s\S]*?\n---(?=\n|$)/u
const NOT_LINE_BREAK = /[^\n]/gu
const JSON_STRING = /"(?:[^"\\]|\\.)*"(?:\s*:)?/gu
const JSON_KEY_END = /(?<!\s)\s*:$/u
const COMPONENT_TAG: Translations["tagGrammar"] = {
  attribute: /\s+[\w:-]+(?:=(?:"[^"]*"|'[^']*'|\{[^}]*\}))?/uy,
  opening: /<\/?[A-Za-z][\w.:-]*/uy,
}
const PROSE_PROP = /\b(?:description|excerpt|title|unreleased)="(?<value>[^"]*)"/gu

const CODE = [
  /^(?<fence>`{3,}(?!`)|~{3,}(?!~))[^\n]*\n[\s\S]*?^\k<fence>[^\S\n]*$/gmu,
  /`[^`\n]+`/gu,
  /^(?:import|export)\s[^\n]*$/gmu,
  /^\[[^\]\n]+\]:[^\n]*$/gmu,
  /(?<=\])\([^)\n]*\)/gu,
  /\[#[^\]\n]*\]/gu,
  /\{\s*[\w.]+(?=\s*,)/gu,
] as const

const LINK = /\bhttps?:\/\/[^\s<>)]+/gu
const ENGLISH_QUOTATION = /“(?:[^“”\n]|\n(?![^\S\n]*\n))*”/gu
const GUILLEMETS = /»[^«»\n]*«/gu

const englishNotePattern = (note: string): RegExp => new RegExp(String.raw`\(${RegExp.escape(note)}\s[^)]*\)`, "gu")

const quotationPattern = ([open, close]: readonly [string, string]): RegExp =>
  new RegExp(String.raw`${open}(?:[^${open}${close}\n]|\n(?![^\S\n]*\n))*${close}`, "gu")

const nonProse = ({ englishNote, quotations }: Translations["glossary"]): readonly RegExp[] => [
  ...CODE,
  englishNotePattern(englishNote),
  LINK,
  ...quotations.map((quotation) => quotationPattern(quotation)),
  ENGLISH_QUOTATION,
  GUILLEMETS,
]

interface JsonString {
  readonly index: number
  readonly key: string
  readonly value: string
}

const blank = (text: string): string => text.replaceAll(NOT_LINE_BREAK, " ")

const proseProps = (tag: string): string => {
  let kept = blank(tag)

  for (const match of tag.matchAll(PROSE_PROP)) {
    const [prop] = match
    const start = match.index + prop.indexOf('"') + 1
    const end = match.index + prop.length - 1

    kept = `${kept.slice(0, start)}${tag.slice(start, end)}${kept.slice(end)}`
  }

  return kept
}

export const readableProse = ({ glossary, text }: { readonly glossary: Translations["glossary"]; readonly text: string }): string => {
  let prose = replaceJsxTags({ grammar: COMPONENT_TAG, replace: proseProps, text })

  for (const pattern of nonProse(glossary)) {
    prose = prose.replaceAll(pattern, blank)
  }

  return prose
}

const frontmatterFields = (yaml: string): (readonly [start: number, end: number])[] => {
  const fields: (readonly [number, number])[] = []

  visit(parseDocument(yaml), {
    Pair: (_, { key, value }) => {
      if (isScalar(key) && PROSE_FIELDS.has(String(key.value)) && isScalar(value)) {
        const [start, end] = translationsZodSchemas.nodeRange.parse(value.range)

        fields.push([start, end])
      }
    },
  })

  return fields
}

const lineAt = ({ index, text }: { readonly index: number; readonly text: string }): number => text.slice(0, index).split("\n").length

const problemsIn = ({
  glossary,
  line,
  text,
}: {
  readonly glossary: Translations["glossary"]
  readonly line: (index: number) => number
  readonly text: string
}): Translations["copyProblem"][] =>
  glossaryMatches({ glossary, text: readableProse({ glossary, text }) }).map(({ index, term: { meaning, never, preferred }, word }) => ({
    line: line(index),
    meaning,
    never,
    preferred,
    word,
  }))

export const literalTextOf = (nodes: readonly MessageFormatElement[]): string =>
  nodes
    .map((node) => {
      if (isLiteralElement(node)) {
        return node.value
      }

      if (isSelectElement(node) || isPluralElement(node)) {
        return Object.values(node.options)
          .map((option) => literalTextOf(option.value))
          .join(" ")
      }

      if (isTagElement(node)) {
        return literalTextOf(node.children)
      }

      return " "
    })
    .join("")

const jsonStrings = (source: string): JsonString[] => {
  const strings: JsonString[] = []
  let key = ""

  for (const match of source.matchAll(JSON_STRING)) {
    const [token] = match
    const text = translationsZodSchemas.text.parse(JSON.parse(token.replace(JSON_KEY_END, "")))

    if (JSON_KEY_END.test(token)) {
      key = text
    } else {
      strings.push({ index: match.index, key, value: text })
    }
  }

  return strings
}

const jsonProblems = ({
  glossary,
  source,
  strings,
}: {
  readonly glossary: Translations["glossary"]
  readonly source: string
  readonly strings: readonly JsonString[]
}): Translations["copyProblem"][] =>
  strings.flatMap(({ index, value }) => problemsIn({ glossary, line: () => lineAt({ index, text: source }), text: value }))

export const messageFileProblems = ({ glossary, source }: Translations["copySource"]): Translations["copyProblem"][] =>
  jsonProblems({
    glossary,
    source,
    strings: jsonStrings(source).map(({ index, key, value }) => ({ index, key, value: literalTextOf(parse(value)) })),
  })

export const courseFileProblems = ({ glossary, source }: Translations["copySource"]): Translations["copyProblem"][] =>
  jsonProblems({ glossary, source, strings: jsonStrings(source).filter(({ key }) => key === glossary.locale) })

export const metaFileProblems = ({ glossary, source }: Translations["copySource"]): Translations["copyProblem"][] =>
  jsonProblems({ glossary, source, strings: jsonStrings(source).filter(({ key }) => PROSE_FIELDS.has(key)) })

export const mdxFileProblems = ({ glossary, source }: Translations["copySource"]): Translations["copyProblem"][] => {
  const [frontmatter = ""] = FRONTMATTER.exec(source) ?? []
  const body = `${blank(frontmatter)}${source.slice(frontmatter.length)}`
  const fields = frontmatterFields(frontmatter.slice(FRONTMATTER_OPEN.length, -FRONTMATTER_CLOSE.length))

  return [
    ...fields.flatMap(([start, end]) =>
      problemsIn({
        glossary,
        line: (index) => lineAt({ index: FRONTMATTER_OPEN.length + start + index, text: source }),
        text: source.slice(FRONTMATTER_OPEN.length + start, FRONTMATTER_OPEN.length + end),
      }),
    ),
    ...problemsIn({ glossary, line: (index) => lineAt({ index, text: body }), text: body }),
  ]
}

const quoted = (term: string): string => `„${term}”`

export const formatCopyProblem = ({
  copyProblem: { line, meaning, never, preferred, word },
  file,
  glossary: { language },
}: {
  readonly copyProblem: Translations["copyProblem"]
  readonly file: string
  readonly glossary: Translations["glossary"]
}): string =>
  `${file}:${line}: „${word}” is „${never}”, which ${language} copy never writes for “${meaning}”; write ${preferred.map((term) => quoted(term)).join(" or ")}`
