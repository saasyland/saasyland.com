import { formatterFor } from "~/src/integrations/use-intl/i18n.format"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { TRANSLATIONS } from "~/src/modules/_core/constants/translations"

const CODE_SPAN_PATTERN = /`[^`\n]+`/gu
const LINK_TARGET_PATTERN = /\]\([^)\s]*\)/gu
const VERSION_PATTERN = /(?<![\p{L}\p{N}._@/-])[v^~]?\p{N}+\.\p{N}+\.\p{N}+(?!\.?\p{N})/gu
const CODE_MARK = "\u0000"
const LINK_MARK = " "
const SPACE = String.raw`[ \u00A0]+`
const CONTEXT_WORDS = 6
const CONTEXT_LENGTH = 60
const DOT_GROUPED_NUMBER = /^\p{N}{1,3}(?:\.\p{N}{3}){2,}$/u
const GROUPED_SAMPLE = 1_000_000
const DOT = "."

const groupsDigitsWithDot = (locale: I18n["locale"]): boolean => formatterFor(locale).number(GROUPED_SAMPLE).includes(DOT)

const blank = ({ mark, pattern, text }: { readonly mark: string; readonly pattern: RegExp; readonly text: string }): string =>
  text.replaceAll(pattern, (found) => mark.repeat(found.length))

const packageBefore = (connectors: readonly string[]): RegExp =>
  new RegExp(`${CODE_MARK}${SPACE}(?:(?:${connectors.map((connector) => connector.replaceAll(" ", SPACE)).join("|")})${SPACE})?$`, "u")

export const packageVersionProblems = ({ locale, text }: { readonly locale: I18n["locale"]; readonly text: string }): string[] => {
  const connectors: readonly string[] = TRANSLATIONS.VERSION_CONNECTORS[locale]
  const before = packageBefore(connectors)
  const marked = blank({
    mark: LINK_MARK,
    pattern: LINK_TARGET_PATTERN,
    text: blank({ mark: CODE_MARK, pattern: CODE_SPAN_PATTERN, text }),
  })
  const allowed = connectors.map((connector) => `“${connector}”`).join(", ")
  const groupedWithDot = groupsDigitsWithDot(locale)

  return Array.from(marked.matchAll(VERSION_PATTERN), (match) => {
    const [version] = match

    return { index: match.index, version }
  })
    .filter(({ index, version }) => !before.test(marked.slice(0, index)) && !(groupedWithDot && DOT_GROUPED_NUMBER.test(version)))
    .map(({ index, version }) => {
      const context = text
        .slice(0, index + version.length)
        .trim()
        .split(/\s+/u)
        .slice(-CONTEXT_WORDS)
        .join(" ")
        .slice(-CONTEXT_LENGTH)

      return `writes ${version} in “${context}” without its package right before it: an exact version follows the package's name in a code span, with at most one of ${allowed} between them`
    })
}
