import type { ReactNode } from "react"

import compile from "@eloqnt/icu-minify/compile"
import {
  type MessageFormatElement,
  isArgumentElement,
  isDateElement,
  isNumberElement,
  isPluralElement,
  isSelectElement,
  isTagElement,
  isTimeElement,
  parse,
} from "@formatjs/icu-messageformat-parser"
import { IntlMessageFormat } from "intl-messageformat"
import { type AbstractIntlMessages, type Messages, _createCache, _createIntlFormatters, createTranslator } from "use-intl"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { loadLocaleMessages } from "~/src/lib/translations/i18n-messages"

const MESSAGE_KEY = "message"

const ARGUMENT_KIND = { DATE: "date", NUMBER: "number", PLURAL: "plural", SELECT: "select", TAG: "tag", TEXT: "text" } as const

type ArgumentKind = (typeof ARGUMENT_KIND)[keyof typeof ARGUMENT_KIND]

const KIND_PRIORITY: readonly ArgumentKind[] = [
  ARGUMENT_KIND.TEXT,
  ARGUMENT_KIND.TAG,
  ARGUMENT_KIND.SELECT,
  ARGUMENT_KIND.DATE,
  ARGUMENT_KIND.NUMBER,
  ARGUMENT_KIND.PLURAL,
]

const PLURAL_SAMPLES = [0, 1, 2, 3, 4, 5, 6, 11, 12, 21, 22, 25, 100, 101, 102, 0.5, 1.5, 1_000_000]

const SAMPLE_DATE = new Date(Date.UTC(2026, 0, 15, 9, 30, 45))

const SAMPLE_NUMBER = 1234.5

const SAMPLE_GREETING = { formatted: "Hello Ada", message: "Hello {name}", values: { name: "Ada" } }

const OTHER_OPTION = "other"

const withDefaultTimeZone = (formats: Readonly<Record<string, Intl.DateTimeFormatOptions>>) =>
  Object.fromEntries(Object.entries(formats).map(([name, format]) => [name, { timeZone: I18N.DEFAULT_TIMEZONE, ...format }]))

const USE_INTL_PARSER_FORMATS = {
  date: withDefaultTimeZone({ ...IntlMessageFormat.formats.date, ...I18N.FORMATS.dateTime }),
  number: I18N.FORMATS.number,
  time: withDefaultTimeZone({ ...IntlMessageFormat.formats.time, ...I18N.FORMATS.dateTime }),
}

const USE_INTL_PARSER_FORMATTERS = _createIntlFormatters(_createCache())

interface Argument {
  readonly kind: ArgumentKind
  readonly options: readonly string[]
  readonly ordinal: boolean
}

const sourceMessages = ({ prefix, tree }: { prefix: string; tree: AbstractIntlMessages | string }): [string, string][] => {
  if (typeof tree === "string") {
    return [[prefix, tree]]
  }

  return Object.entries(tree).flatMap(([key, entry]) => sourceMessages({ prefix: `${prefix}.${key}`, tree: entry }))
}

const argumentsOf = (elements: readonly MessageFormatElement[]): [string, Argument][] =>
  elements.flatMap((element): [string, Argument][] => {
    if (isSelectElement(element)) {
      const branches = Object.values(element.options).flatMap(({ value }) => argumentsOf(value))

      return [[element.value, { kind: ARGUMENT_KIND.SELECT, options: Object.keys(element.options), ordinal: false }], ...branches]
    }

    if (isPluralElement(element)) {
      const branches = Object.values(element.options).flatMap(({ value }) => argumentsOf(value))
      const plural = { kind: ARGUMENT_KIND.PLURAL, options: Object.keys(element.options), ordinal: element.pluralType === "ordinal" }

      return [[element.value, plural], ...branches]
    }

    if (isTagElement(element)) {
      return [[element.value, { kind: ARGUMENT_KIND.TAG, options: [], ordinal: false }], ...argumentsOf(element.children)]
    }

    if (isNumberElement(element)) {
      return [[element.value, { kind: ARGUMENT_KIND.NUMBER, options: [], ordinal: false }]]
    }

    if (isDateElement(element) || isTimeElement(element)) {
      return [[element.value, { kind: ARGUMENT_KIND.DATE, options: [], ordinal: false }]]
    }

    if (isArgumentElement(element)) {
      return [[element.value, { kind: ARGUMENT_KIND.TEXT, options: [], ordinal: false }]]
    }

    return []
  })

const pluralSample = ({ locale, option, ordinal }: { locale: I18n["locale"]; option: string; ordinal: boolean }): number => {
  if (option.startsWith("=")) {
    return Number(option.slice(1))
  }

  const rules = new Intl.PluralRules(locale, { type: ordinal ? "ordinal" : "cardinal" })

  return PLURAL_SAMPLES.find((sample) => rules.select(sample) === option) ?? SAMPLE_NUMBER
}

const textOf = (node: ReactNode): string => {
  const text = testingZodSchemas.textOrTexts.parse(node)

  return typeof text === "string" ? text : text.join("")
}

const tag =
  (name: string) =>
  (chunks: ReactNode): string =>
    `<${name}>${textOf(chunks)}</${name}>`

const SAMPLE_VALUES: Record<
  ArgumentKind,
  (sample: {
    argument: Argument
    locale: I18n["locale"]
    name: string
    option: string
  }) => Date | number | string | ((chunks: ReactNode) => string)
> = {
  [ARGUMENT_KIND.DATE]: () => SAMPLE_DATE,
  [ARGUMENT_KIND.NUMBER]: () => SAMPLE_NUMBER,
  [ARGUMENT_KIND.PLURAL]: ({ argument, locale, option }) => pluralSample({ locale, option, ordinal: argument.ordinal }),
  [ARGUMENT_KIND.SELECT]: ({ option }) => option,
  [ARGUMENT_KIND.TAG]: ({ name }) => tag(name),
  [ARGUMENT_KIND.TEXT]: ({ name }) => `«${name}»`,
}

const sampleValue = ({ argument, locale, name, round }: { argument: Argument; locale: I18n["locale"]; name: string; round: number }) => {
  const option = argument.options.at(round % Math.max(argument.options.length, 1)) ?? OTHER_OPTION

  return SAMPLE_VALUES[argument.kind]({ argument, locale, name, option })
}

const sampleRounds = ({ locale, source }: { locale: I18n["locale"]; source: string }) => {
  const found = new Map<string, Argument>()

  for (const [name, argument] of argumentsOf(parse(source))) {
    const known = found.get(name)

    if (!known || KIND_PRIORITY.indexOf(argument.kind) > KIND_PRIORITY.indexOf(known.kind)) {
      found.set(name, argument)
    }
  }

  const rounds = Math.max(1, ...[...found.values()].map(({ options }) => options.length))

  return Array.from({ length: rounds }, (_, round) =>
    Object.fromEntries([...found].map(([name, argument]) => [name, sampleValue({ argument, locale, name, round })])),
  )
}

const throwError = (error: Error): never => {
  throw error
}

const parsedMessage = ({ locale, source }: { locale: I18n["locale"]; source: string }) =>
  new IntlMessageFormat(source, locale, USE_INTL_PARSER_FORMATS, {
    formatters: {
      ...USE_INTL_PARSER_FORMATTERS,

      getDateTimeFormat: (locales, options) =>
        USE_INTL_PARSER_FORMATTERS.getDateTimeFormat(locales, { ...options, timeZone: options?.timeZone ?? I18N.DEFAULT_TIMEZONE }),
    },
  })

const formattedMessages = (locale: I18n["locale"]) =>
  sourceMessages({ prefix: locale, tree: loadLocaleMessages({ locale }) }).flatMap(([key, source]) => {
    const parsed = parsedMessage({ locale, source })
    const t = createTranslator<Messages>({
      formats: I18N.FORMATS,
      locale,
      messages: { [MESSAGE_KEY]: compile(source) },
      onError: throwError,
      timeZone: I18N.DEFAULT_TIMEZONE,
    })

    return sampleRounds({ locale, source }).map((values) => ({
      compiled: textOf(t.rich(MESSAGE_KEY, values)),
      key,
      parsed: textOf(parsed.format(values)),
      values,
    }))
  })

describe("use-intl under Vitest", () => {
  it("formats with the format-only formatter, which formats a compiled message and returns a source string as it is", () => {
    const compiled = createTranslator<Messages>({
      locale: I18N.DEFAULT_LOCALE,
      messages: { [MESSAGE_KEY]: compile(SAMPLE_GREETING.message) },
    })
    const source = createTranslator({ locale: I18N.DEFAULT_LOCALE, messages: { [MESSAGE_KEY]: SAMPLE_GREETING.message } })

    expect(compiled(MESSAGE_KEY, SAMPLE_GREETING.values)).toBe(SAMPLE_GREETING.formatted)
    expect(source(MESSAGE_KEY, SAMPLE_GREETING.values)).toBe(SAMPLE_GREETING.message)
  })
})

describe("the precompiled messages", () => {
  it.each(I18N.SUPPORTED_LOCALES)("format every %s message exactly as the runtime ICU parser does", (locale) => {
    const formatted = formattedMessages(locale)

    expect(formatted.length).toBeGreaterThan(0)
    expect(formatted.filter(({ compiled, parsed }) => compiled !== parsed)).toStrictEqual([])
  })
})
