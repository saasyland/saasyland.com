import { readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

const SWITCHED_OFF = /"(?<rule>[\w@/-]+)": "off"/gu
const EXCEPTIONS_SECTION = /^### .*\[#lint-exceptions\]\n(?<section>[\s\S]*?)^## /mu
const NAMED = /`(?<rule>[\w@/-]+)`/gu
const OFF_COLUMN = /^\|(?<rules>[^|]+)\|/gmu

const namesIn = ({ pattern, text }: { readonly pattern: RegExp; readonly text: string }): string[] =>
  Array.from(text.matchAll(pattern), ({ groups }) => groups?.["rule"] ?? "")

const OFF = new Set(namesIn({ pattern: SWITCHED_OFF, text: readFileSync("vite.config.ts", "utf8") }))

const exceptionsIn = (locale: string): string =>
  EXCEPTIONS_SECTION.exec(readFileSync(`content/docs/testing/lint-and-format.${locale}.mdx`, "utf8"))?.groups?.["section"] ?? ""

const tableOf = (locale: string): string[] =>
  Array.from(exceptionsIn(locale).matchAll(OFF_COLUMN), ({ groups }) => groups?.["rules"] ?? "").flatMap((rules) =>
    namesIn({ pattern: NAMED, text: rules }),
  )

describe("the lint rules that vite.config.ts switches off", () => {
  it("finds the rules that are off", () => {
    expect([...OFF]).toStrictEqual(expect.arrayContaining(["import/no-named-export", "vitest/no-hooks"]))
  })

  it.each(I18N.SUPPORTED_LOCALES)("each have their reason in the %s docs", (locale) => {
    const named = new Set(namesIn({ pattern: NAMED, text: exceptionsIn(locale) }))

    expect([...OFF].filter((rule) => !named.has(rule))).toStrictEqual([])
  })

  it.each(I18N.SUPPORTED_LOCALES)("leave the table of the %s docs once they are on again", (locale) => {
    const listed = tableOf(locale)

    expect(listed).toContain("no-ternary")
    expect(listed.filter((rule) => !OFF.has(rule))).toStrictEqual([])
  })
})
