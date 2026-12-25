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

import { FAILURE_EXIT_CODE, runProgram } from "~/src/platform/executables"
import { formOfAddressProblems } from "~/src/platform/translations/forms-of-address"
import { literalTextOf } from "~/src/platform/translations/glossary-copy"
import {
  noBreakSpaceProblems,
  numberSpaceProblems,
  percentSpaceProblems,
  productNameSpaceProblems,
} from "~/src/platform/translations/no-break-spaces"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { abbreviationHyphenProblems } from "~/src/lib/abbreviation-hyphens"
import { numberHyphenProblems } from "~/src/lib/number-hyphens"
import { attempt } from "~/src/lib/result"
import { codeUnitOrder } from "~/src/lib/sort-order"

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

const argumentsOf = ({
  nodes,
  result = new Set<string>(),
}: {
  readonly nodes: MessageFormatElement[]
  readonly result?: Set<string>
}): string[] => {
  for (const node of nodes) {
    if (!isLiteralElement(node) && !isPoundElement(node)) {
      result.add(`${node.type}:${node.value}`)
    }

    if (isSelectElement(node) || isPluralElement(node)) {
      for (const option of Object.values(node.options)) {
        argumentsOf({ nodes: option.value, result })
      }
    }

    if (isTagElement(node)) {
      argumentsOf({ nodes: node.children, result })
    }
  }

  return [...result].toSorted(codeUnitOrder)
}

const literalsOf = (nodes: readonly MessageFormatElement[]): string[] =>
  nodes.flatMap((node) => {
    if (isLiteralElement(node)) {
      return [node.value]
    }

    if (isSelectElement(node) || isPluralElement(node)) {
      return Object.values(node.options).flatMap((option) => literalsOf(option.value))
    }

    if (isTagElement(node)) {
      return literalsOf(node.children)
    }

    return []
  })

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

export const messageProblems = ({ locale, original, value }: { locale: SupportedLocale; original: string; value: string }): string[] => {
  const problems: string[] = []

  const messages = attempt(() => ({ parsed: parse(value), parsedOriginal: parse(original) }))
  if (messages.ok) {
    const { parsed, parsedOriginal } = messages.value
    if (!isDeepStrictEqual(argumentsOf({ nodes: parsedOriginal }), argumentsOf({ nodes: parsed }))) {
      problems.push("changed ICU arguments or tags")
    }

    const text = literalTextOf(parsed)
    problems.push(
      ...codeOf(literalTextOf(parsedOriginal))
        .filter((code) => !text.includes(code))
        .map((code) => `changed the path or command ${code}`),
      ...formOfAddressProblems({ locale, text }),
      ...literalsOf(parsed).flatMap((literal) => noBreakSpaceProblems({ locale, text: literal })),
      ...literalsOf(parsed).flatMap((literal) => productNameSpaceProblems(literal)),
      ...numberProbesOf(parsed).flatMap((probe) => numberSpaceProblems(probe)),
      ...numberProbesOf(parsed).flatMap((probe) => percentSpaceProblems({ locale, text: probe })),
      ...numberHyphenProblems(parsed),
      ...literalsOf(parsed).flatMap((literal) => abbreviationHyphenProblems(literal)),
    )
    if (locale !== I18N.DEFAULT_LOCALE && value === original && (text.match(/\p{L}+/gu)?.length ?? 0) >= MIN_UNTRANSLATED_WORDS) {
      problems.push("untranslated English text")
    }

    if (value.includes("`") && !original.includes("`")) {
      problems.push("unexpected Markdown code")
    }

    if (TRANSLATION_INSTRUCTIONS_PATTERN.test(value)) {
      problems.push("translation instructions in visible copy")
    }

    if (TRANSLATION_MARKER_PATTERN.test(value)) {
      problems.push("unresolved translation marker")
    }

    return problems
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
  const problems = messageFormatProblems(root)

  if (problems.length > 0) {
    console.error(problems.join("\n"))
    process.exitCode = FAILURE_EXIT_CODE
  } else {
    console.log(MESSAGE_FORMATS_PASSED)
  }
}

runProgram({ main: checkMessageFormats, meta: import.meta })
