import {
  type MessageFormatElement,
  isLiteralElement,
  isNumberElement,
  isPluralElement,
  isPoundElement,
  isSelectElement,
  isTagElement,
  parse,
} from "@formatjs/icu-messageformat-parser"
import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import process from "node:process"
import { isDeepStrictEqual } from "node:util"
import * as zod from "zod"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { abbreviationHyphenProblems } from "~/src/lib/checks/abbreviation-hyphens"
import { numberHyphenProblems } from "~/src/lib/checks/number-hyphens"
import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { attempt } from "~/src/lib/errors/result"
import { runProgram } from "~/src/lib/programs/executables"
import { reportProblems } from "~/src/lib/programs/report-problems"
import { formOfAddressProblems } from "~/src/lib/translations/forms-of-address"
import { literalTextOf } from "~/src/lib/translations/glossary-copy"
import {
  noBreakSpaceProblems,
  numberSpaceProblems,
  percentSpaceProblems,
  productNameSpaceProblems,
} from "~/src/lib/translations/no-break-spaces"

const MIN_UNTRANSLATED_WORDS = 5
const NUMBER_PROBE = "0"
const ARGUMENT_PROBE = "\uFFFC"

const MESSAGES_DIR = "messages"
const TRANSLATION_INSTRUCTIONS_PATTERN = /please provide the (?:english |source )?text|I am ready when you are|here is the translation/iu
const TRANSLATION_MARKER_PATTERN = /ZXQ\d+QXZ|<ph\d+|▁|\{"translation":/u
const PATH_PATTERN = /(?<![\w./-])\.?[a-z0-9][\w.@-]*\/[\w.@/-]*/gu
const COMMAND_PATTERN = /\b(?:bun run|bunx|npx|vp) [\w@][\w:@./-]*[\w/]/gu

const messageTreeSchema = zod.record(zod.string(), zod.unknown())

const flatten = ({ node, prefix = "" }: { readonly node: unknown; readonly prefix?: string }): [string, string][] => {
  if (typeof node === "string") {
    return [[prefix, node]]
  }

  return Object.entries(messageTreeSchema.parse(node)).flatMap(([key, value]) =>
    flatten({ node: value, prefix: prefix === "" ? key : `${prefix}.${key}` }),
  )
}

const readMessages = ({
  file,
  locale,
  root,
}: {
  readonly file: string
  readonly locale: string
  readonly root: string
}): [string, string][] => {
  const path = join(root, MESSAGES_DIR, locale, file)

  return flatten({ node: JSON.parse(readFileSync(path, "utf8")) })
}

const nestedIn = (node: MessageFormatElement): (readonly MessageFormatElement[])[] => {
  if (isSelectElement(node) || isPluralElement(node)) {
    return Object.values(node.options).map(({ value }) => value)
  }

  return isTagElement(node) ? [node.children] : []
}

const argumentNamesOf = (nodes: readonly MessageFormatElement[]): string[] =>
  nodes.flatMap((node) => [
    ...(isLiteralElement(node) || isPoundElement(node) ? [] : [`${node.type}:${node.value}`]),
    ...nestedIn(node).flatMap((nested) => argumentNamesOf(nested)),
  ])

const argumentsOf = (nodes: readonly MessageFormatElement[]): string[] => [...new Set(argumentNamesOf(nodes))].toSorted(codeUnitOrder)

const literalsOf = (nodes: readonly MessageFormatElement[]): string[] =>
  nodes.flatMap((node) => (isLiteralElement(node) ? [node.value] : nestedIn(node).flatMap((nested) => literalsOf(nested))))

const numberProbe = ({ nodes, probes }: { readonly nodes: readonly MessageFormatElement[]; readonly probes: string[] }): string =>
  nodes
    .map((node) => {
      if (isLiteralElement(node)) {
        return node.value
      }

      if (isNumberElement(node) || isPoundElement(node)) {
        return NUMBER_PROBE
      }

      if (isTagElement(node)) {
        return numberProbe({ nodes: node.children, probes })
      }

      if (isSelectElement(node) || isPluralElement(node)) {
        probes.push(...Object.values(node.options).map((option) => numberProbe({ nodes: option.value, probes })))
      }

      return ARGUMENT_PROBE
    })
    .join("")

const numberProbesOf = (nodes: readonly MessageFormatElement[]): string[] => {
  const probes: string[] = []

  return [numberProbe({ nodes, probes }), ...probes]
}

const codeOf = (text: string): string[] => [...(text.match(PATH_PATTERN) ?? []), ...(text.match(COMMAND_PATTERN) ?? [])]

interface TranslatedMessage {
  readonly locale: SupportedLocale
  readonly original: string
  readonly value: string
}

const copyProblems = ({ locale, original, text, value }: TranslatedMessage & { readonly text: string }): string[] => {
  const isUntranslated =
    locale !== I18N.DEFAULT_LOCALE && value === original && (text.match(/\p{L}+/gu)?.length ?? 0) >= MIN_UNTRANSLATED_WORDS

  return [
    { found: isUntranslated, problem: "untranslated English text" },
    { found: value.includes("`") && !original.includes("`"), problem: "unexpected Markdown code" },
    { found: TRANSLATION_INSTRUCTIONS_PATTERN.test(value), problem: "translation instructions in visible copy" },
    { found: TRANSLATION_MARKER_PATTERN.test(value), problem: "unresolved translation marker" },
  ]
    .filter(({ found }) => found)
    .map(({ problem }) => problem)
}

export const messageProblems = ({ locale, original, value }: TranslatedMessage): string[] => {
  const messages = attempt(() => ({ parsed: parse(value), parsedOriginal: parse(original) }))

  if (messages.ok) {
    const { parsed, parsedOriginal } = messages.value
    const text = literalTextOf(parsed)
    const literals = literalsOf(parsed)
    const probes = numberProbesOf(parsed)

    return [
      ...(isDeepStrictEqual(argumentsOf(parsedOriginal), argumentsOf(parsed)) ? [] : ["changed ICU arguments or tags"]),
      ...codeOf(literalTextOf(parsedOriginal))
        .filter((code) => !text.includes(code))
        .map((code) => `changed the path or command ${code}`),
      ...formOfAddressProblems({ locale, text }),
      ...literals.flatMap((literal) => noBreakSpaceProblems({ locale, text: literal })),
      ...literals.flatMap((literal) => productNameSpaceProblems(literal)),
      ...probes.flatMap((probe) => numberSpaceProblems(probe)),
      ...probes.flatMap((probe) => percentSpaceProblems({ locale, text: probe })),
      ...numberHyphenProblems(parsed),
      ...literals.flatMap((literal) => abbreviationHyphenProblems(literal)),
      ...copyProblems({ locale, original, text, value }),
    ]
  }

  return [messages.error.message]
}

export const messageFormatProblems = (root = process.cwd()): string[] =>
  readdirSync(join(root, MESSAGES_DIR, I18N.DEFAULT_LOCALE))
    .filter((name) => name.endsWith(".json"))
    .flatMap((file) => {
      const source = new Map(readMessages({ file, locale: I18N.DEFAULT_LOCALE, root }))

      return I18N.SUPPORTED_LOCALES.flatMap((locale) =>
        readMessages({ file, locale, root }).flatMap(([key, value]) =>
          messageProblems({ locale, original: source.get(key) ?? "", value }).map((problem) => `${locale}/${file}:${key}: ${problem}`),
        ),
      )
    })

export const MESSAGE_FORMATS_PASSED =
  "✅ Every translated message parses, preserves its ICU arguments, rich-text tags, paths and commands, puts a no-break space wherever its locale needs one, wherever a number, a separator or a dash must not start or end a line apart from its word and inside every product name, puts no space before a percent sign where its locale writes none, and joins no number to its word, and no abbreviation to another, with an ordinary hyphen."

export const checkMessageFormats = (root = process.cwd()): void => {
  reportProblems({ passed: MESSAGE_FORMATS_PASSED, problems: messageFormatProblems(root) })
}

runProgram({ main: checkMessageFormats, meta: import.meta })
