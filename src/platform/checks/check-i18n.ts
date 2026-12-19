#!/usr/bin/env bun

import * as STACK from "@saasyland/stack"
import * as STACK_API from "@saasyland/stack/api"
import * as STACK_CLI from "@saasyland/stack/cli"
import { readFileSync, readdirSync } from "node:fs"
import { join, posix } from "node:path"
import process from "node:process"
import type { AbstractIntlMessages } from "use-intl"

import { FAILURE_EXIT_CODE, runProgram } from "~/src/platform/executables"
import { loadLocaleMessages } from "~/src/platform/translations/i18n-messages"
import { type RenderedKey, headingPunctuationProblems, renderedKeys } from "~/src/platform/translations/rendered-headings"
import { WHOLE_KEY } from "~/src/platform/translations/source-values"
import {
  KEY_SEPARATOR,
  type KeyRead,
  TRANSLATOR_METHOD,
  type TranslationUsage,
  analyzeTranslations,
} from "~/src/platform/translations/translation-usage"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

const SOURCE_LOCALE = I18N.DEFAULT_LOCALE
const SOURCE_DIRECTORIES = ["src", "remotion/src"] as const
const MESSAGES_DIRECTORY = "messages"
const SOURCE_EXTENSIONS = [".ts", ".tsx"] as const
const TEST_DIRECTORY = "/__test__/"
const DECLARATION_EXTENSION = ".d.ts"

const CATALOGUE_NAMESPACES = ["countries", "currencies", "flow-features", "lint-exceptions", "locales", "timezones"] as const

const PAGE_METADATA_PATTERN = /^[\w.-]+\.metadata\.(?:description|title)$/u
const NO_NAMES: ReadonlySet<string> = new Set()

const compareAlphabetically = (left: string, right: string): number => left.localeCompare(right)

const flattenMessageKeys = ({ messages, prefix = "" }: { readonly messages: AbstractIntlMessages; readonly prefix?: string }): string[] =>
  Object.entries(messages).flatMap(([key, nested]) => {
    const path = prefix.length > 0 ? `${prefix}.${key}` : key

    if (typeof nested === "string") {
      return [path]
    }

    return flattenMessageKeys({ messages: nested, prefix: path })
  })

interface LocaleFiles {
  readonly locale: string
  readonly root: string
}

const messagesOf = ({ locale, root }: LocaleFiles): AbstractIntlMessages =>
  loadLocaleMessages({ locale, messagesDirectory: join(root, MESSAGES_DIRECTORY) })

const loadLocaleKeys = (files: LocaleFiles): Set<string> => new Set(flattenMessageKeys({ messages: messagesOf(files) }))

const localeParityProblems = ({ locale, root, sourceKeys }: LocaleFiles & { sourceKeys: Set<string> }): string[] => {
  const localeKeys = loadLocaleKeys({ locale, root })
  const missing = [...sourceKeys].filter((key) => !localeKeys.has(key)).toSorted(compareAlphabetically)
  const extra = [...localeKeys].filter((key) => !sourceKeys.has(key)).toSorted(compareAlphabetically)

  if (missing.length === 0 && extra.length === 0) {
    return []
  }

  return [
    `Locale "${locale}" is out of sync with "${SOURCE_LOCALE}":`,
    ...missing.map((key) => `  missing: ${key}`),
    ...extra.map((key) => `  extra: ${key}`),
  ]
}

const checkLocaleParity = (root: string): boolean => {
  const sourceKeys = loadLocaleKeys({ locale: SOURCE_LOCALE, root })
  const problems = I18N.SUPPORTED_LOCALES.filter((locale) => locale !== SOURCE_LOCALE).flatMap((locale) =>
    localeParityProblems({ locale, root, sourceKeys }),
  )

  if (problems.length === 0) {
    process.stdout.write(`✅ Translation keys are in sync across ${I18N.SUPPORTED_LOCALES.join(", ")}.\n`)

    return true
  }

  process.stderr.write("\n❌ Translation locale parity check failed.\n\n")
  process.stderr.write(`${problems.join("\n")}\n\n`)
  process.stderr.write(`Update messages/{locale}/*.json so every locale matches ${SOURCE_LOCALE} keys exactly.\n\n`)

  return false
}

const collectSourceFiles = ({ directory, root }: { directory: string; root: string }): string[] =>
  readdirSync(join(root, directory), { withFileTypes: true }).flatMap((entry) => {
    const path = posix.join(directory, entry.name)

    if (entry.isDirectory()) {
      return collectSourceFiles({ directory: path, root })
    }

    return SOURCE_EXTENSIONS.some((extension) => path.endsWith(extension)) ? [path] : []
  })

const isApplicationSource = (file: string): boolean => !file.includes(TEST_DIRECTORY) && !file.endsWith(DECLARATION_EXTENSION)

const hasMessage = ({ key, messages }: { readonly key: string; readonly messages: AbstractIntlMessages }): boolean => {
  let node: AbstractIntlMessages | string | undefined = messages

  for (const segment of key.split(KEY_SEPARATOR)) {
    if (node === undefined || typeof node === "string") {
      return false
    }

    node = node[segment]
  }

  return node !== undefined
}

export const missingKeys = ({
  messages,
  usage,
}: {
  readonly messages: AbstractIntlMessages
  readonly usage: TranslationUsage
}): string[] => [
  ...new Set(
    usage.reads
      .filter(
        ({ method, parts }) => parts.length === 1 && method !== TRANSLATOR_METHOD.HAS && !hasMessage({ key: parts.join(""), messages }),
      )
      .map(({ file, line, parts }) => `  ${file}:${String(line)}: ${parts.join("")}`),
  ),
]

interface UsageCheck {
  readonly root: string
  readonly usage: TranslationUsage
}

const checkStaticKeys = ({ root, usage }: UsageCheck): boolean => {
  const missing = missingKeys({ messages: messagesOf({ locale: SOURCE_LOCALE, root }), usage })

  if (missing.length === 0) {
    process.stdout.write("✅ Every static translation key resolves in the namespace of its translator.\n")

    return true
  }

  process.stderr.write("\n❌ Translation keys do not resolve in the namespace of their translator.\n\n")
  process.stderr.write(`${missing.join("\n")}\n\n`)
  process.stderr.write(`Add the key to messages/${SOURCE_LOCALE}/*.json, or read it with a translator of the namespace that holds it.\n\n`)

  return false
}

const stringValues = (value: unknown): string[] => {
  if (typeof value === "string") {
    return [value]
  }

  if (value === null || typeof value !== "object") {
    return []
  }

  return Object.values(value).flatMap((nested) => stringValues(nested))
}

export const recordContractNames = ({
  modules,
  usage,
}: {
  readonly modules: readonly unknown[]
  readonly usage: TranslationUsage
}): void => {
  for (const name of modules.flatMap((module) => stringValues(module))) {
    usage.declared.add(name)
  }
}

const nameEnds = (text: string): number[] => Array.from({ length: text.length }, (_, index) => index + 1)

interface Placeholders {
  readonly isName: (name: string) => boolean
  readonly subtree: boolean
}

const matchesParts = ({
  key,
  parts,
  placeholders,
}: {
  readonly key: string
  readonly parts: readonly string[]
  readonly placeholders: Placeholders
}): boolean => {
  const [first = "", ...rest] = parts

  if (!key.startsWith(first)) {
    return false
  }

  const remaining = key.slice(first.length)

  if (rest.length === 0) {
    return remaining.length === 0 || (placeholders.subtree && remaining.startsWith(KEY_SEPARATOR))
  }

  return nameEnds(remaining).some(
    (end) => placeholders.isName(remaining.slice(0, end)) && matchesParts({ key: remaining.slice(end), parts: rest, placeholders }),
  )
}

const isWholeKey = (parts: readonly string[]): boolean => parts.length === WHOLE_KEY.length && parts.every((part) => part.length === 0)

const readsKey = ({
  key,
  keyRead: { file, method, parts },
  usage,
}: {
  readonly key: string
  readonly keyRead: KeyRead
  readonly usage: TranslationUsage
}): boolean => {
  const own = usage.own.get(file) ?? NO_NAMES
  const given = usage.given.get(file) ?? NO_NAMES
  const isLocal = (name: string): boolean => own.has(name) || given.has(name)
  const isName = (name: string): boolean => usage.declared.has(name) || isLocal(name)
  const placeholders = { isName, subtree: method === TRANSLATOR_METHOD.RAW }
  const [first, ...rest] = parts

  if (first !== "" || isWholeKey(parts)) {
    return matchesParts({ key, parts, placeholders })
  }

  return nameEnds(key).some((end) => isLocal(key.slice(0, end)) && matchesParts({ key: key.slice(end), parts: rest, placeholders }))
}

export const isUsedKey = ({ key, usage }: { readonly key: string; readonly usage: TranslationUsage }): boolean =>
  CATALOGUE_NAMESPACES.some((namespace) => key.startsWith(`${namespace}${KEY_SEPARATOR}`)) ||
  PAGE_METADATA_PATTERN.test(key) ||
  usage.reads.some((read) => readsKey({ key, keyRead: read, usage }))

const checkUnusedKeys = ({ root, usage }: UsageCheck): boolean => {
  const unused = [...loadLocaleKeys({ locale: SOURCE_LOCALE, root })]
    .filter((key) => !isUsedKey({ key, usage }))
    .toSorted(compareAlphabetically)

  if (unused.length === 0) {
    process.stdout.write("✅ Every translation key is rendered by the application.\n")

    return true
  }

  process.stderr.write("\n❌ Translation keys that no source file renders.\n\n")
  const unusedList = unused.map((key) => `  ${key}`).join("\n")
  process.stderr.write(`${unusedList}\n\n`)
  process.stderr.write("Delete them from messages/{locale}/*.json in every locale, or render them.\n\n")

  return false
}

export const renderedMessageKeys = ({
  keys,
  usage,
}: {
  readonly keys: readonly string[]
  readonly usage: TranslationUsage
}): RenderedKey[] => {
  const declaredOnly = { ...usage, given: new Map(), own: new Map() }

  return renderedKeys({ keys, readsKey: ({ key, read }) => readsKey({ key, keyRead: read, usage: declaredOnly }), usage })
}

const checkHeadingPunctuation = ({ root, usage }: UsageCheck): boolean => {
  const keys = [...loadLocaleKeys({ locale: SOURCE_LOCALE, root })]
  const rendered = renderedMessageKeys({ keys, usage })
  const messages = new Map(I18N.SUPPORTED_LOCALES.map((locale) => [locale, messagesOf({ locale, root })]))
  const problems = headingPunctuationProblems({ keys, messages, rendered })

  if (problems.length === 0) {
    process.stdout.write(
      "✅ Every heading of a marketing page ends a sentence, and no title, label, link, button or reference heading does.\n",
    )

    return true
  }

  process.stderr.write("\n❌ Headings and labels that break the punctuation rule.\n\n")
  process.stderr.write(`${problems.join("\n")}\n\n`)
  process.stderr.write("See https://saasyland.com/docs/conventions/translations#headings for the rule.\n\n")

  return false
}

const checkTranslationKeys = (root: string): boolean => {
  const usage = analyzeTranslations({
    files: SOURCE_DIRECTORIES.flatMap((directory) => collectSourceFiles({ directory, root })).filter((file) => isApplicationSource(file)),
    read: (file) => readFileSync(join(root, file), "utf8"),
  })

  recordContractNames({ modules: [STACK, STACK_API, STACK_CLI], usage })

  return checkStaticKeys({ root, usage }) && checkUnusedKeys({ root, usage }) && checkHeadingPunctuation({ root, usage })
}

export const checkI18n = (root = process.cwd()): void => {
  if (!checkLocaleParity(root) || !checkTranslationKeys(root)) {
    process.exitCode = FAILURE_EXIT_CODE
  }
}

await runProgram({ main: checkI18n, meta: import.meta })
