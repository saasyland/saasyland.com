import { globSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

const FEMININE_UNITS = ["hour", "minute", "second"] as const
const EVERY_UNIT = ["day", ...FEMININE_UNITS] as const

const GERMAN_DATIVE_PREPOSITIONS = ["aus", "bei", "binnen", "in", "mit", "nach", "seit", "von", "vor", "zu"] as const
const GERMAN_MODIFIERS = ["mehr als", "weniger als"] as const
const POLISH_PREPOSITIONS = {
  genitive: ["bez", "dla", "do", "od", "około", "podczas", "w ciągu", "w czasie", "w trakcie"],
  locativeOrInstrumental: ["między", "nad", "o", "po", "pod", "przed", "przy", "z", "ze"],
} as const
const POLISH_MODIFIERS = ["co najmniej", "co najwyżej", "maksymalnie", "mniej niż", "najwyżej", "więcej niż"] as const
const UKRAINIAN_PREPOSITIONS = {
  genitive: ["без", "близько", "в межах", "від", "впродовж", "для", "до", "з", "зі", "із", "після", "протягом", "у межах", "упродовж"],
  locativeOrInstrumental: ["між", "над", "о", "об", "перед", "по", "під", "при"],
} as const
const UKRAINIAN_MODIFIERS = ["максимум", "менш ніж", "не більше ніж", "не менше ніж", "щонайбільше", "щонайменше"] as const

const words = (phrases: readonly string[]): string => phrases.map((phrase) => phrase.replaceAll(" ", String.raw`\s+`)).join("|")

const unitFactAfter = ({
  modifiers,
  prepositions,
  units,
}: {
  readonly modifiers: readonly string[]
  readonly prepositions: readonly string[]
  readonly units: readonly string[]
}): RegExp =>
  new RegExp(
    String.raw`(?<!\p{L})(?:${words(prepositions)})(?:\s+(?:${words(modifiers)}))?\s+<RepositoryFact\b[^>]*\bunit="(?:${units.join("|")})"[^>]*/>`,
    "giu",
  )

const GERMAN_UNIT_FACT_AFTER_PREPOSITION = [
  unitFactAfter({ modifiers: GERMAN_MODIFIERS, prepositions: GERMAN_DATIVE_PREPOSITIONS, units: ["day"] }),
]
const POLISH_UNIT_FACT_AFTER_PREPOSITION = [
  unitFactAfter({ modifiers: POLISH_MODIFIERS, prepositions: POLISH_PREPOSITIONS.locativeOrInstrumental, units: EVERY_UNIT }),
  unitFactAfter({ modifiers: POLISH_MODIFIERS, prepositions: POLISH_PREPOSITIONS.genitive, units: FEMININE_UNITS }),
]
const UKRAINIAN_UNIT_FACT_AFTER_PREPOSITION = [
  unitFactAfter({ modifiers: UKRAINIAN_MODIFIERS, prepositions: UKRAINIAN_PREPOSITIONS.locativeOrInstrumental, units: EVERY_UNIT }),
  unitFactAfter({ modifiers: UKRAINIAN_MODIFIERS, prepositions: UKRAINIAN_PREPOSITIONS.genitive, units: EVERY_UNIT }),
]

const factsAfter = ({ patterns, text }: { readonly patterns: readonly RegExp[]; readonly text: string }): string[] =>
  patterns.flatMap((pattern) => text.match(pattern) ?? [])

const german = (text: string): string[] => factsAfter({ patterns: GERMAN_UNIT_FACT_AFTER_PREPOSITION, text })

const polish = (text: string): string[] => factsAfter({ patterns: POLISH_UNIT_FACT_AFTER_PREPOSITION, text })

const ukrainian = (text: string): string[] => factsAfter({ patterns: UKRAINIAN_UNIT_FACT_AFTER_PREPOSITION, text })

const contentFacts = ({ locale, patterns }: { readonly locale: string; readonly patterns: readonly RegExp[] }): string[] =>
  globSync(`content/**/*.${locale}.mdx`).flatMap((file) =>
    factsAfter({ patterns, text: readFileSync(file, "utf8") }).map((fact) => `${file}: ${fact}`),
  )

describe("the grammatical case of a fact with a unit", () => {
  it("finds a German day fact after a preposition that takes the dative, and none after a verb that takes the nominative", () => {
    expect(german('innerhalb von <RepositoryFact name="refundWithdrawalDays" unit="day" /> zurück')).toHaveLength(1)
    expect(german('vor weniger als <RepositoryFact name="minimumReleaseAgeDays" unit="day" /> veröffentlicht')).toHaveLength(1)
    expect(german('die Frist beträgt <RepositoryFact name="refundWithdrawalDays" unit="day" />')).toStrictEqual([])
  })

  it("finds a Polish unit fact after a preposition whose case the formatter cannot print, and none where it prints the right case", () => {
    expect(polish('gdy po <RepositoryFact name="activationTimeoutSeconds" unit="second" /> licencji')).toHaveLength(1)
    expect(polish('dopiero po maksymalnie <RepositoryFact name="sessionCookieCacheSeconds" unit="second" />;')).toHaveLength(1)
    expect(polish('w ciągu <RepositoryFact name="checkoutOverlayGraceSeconds" unit="second" />')).toHaveLength(1)
    expect(
      polish('od <RepositoryFact name="headStartLowHours" /> do <RepositoryFact name="headStartHighHours" unit="hour" />'),
    ).toHaveLength(1)
    expect(polish('pełny zwrot w ciągu <RepositoryFact name="refundWithdrawalDays" unit="day" />')).toStrictEqual([])
    expect(polish('sprawdza sesję co <RepositoryFact name="verificationPollSeconds" unit="second" />')).toStrictEqual([])
    expect(polish('okno czasowe to <RepositoryFact name="rateLimitWindowSeconds" unit="second" />')).toStrictEqual([])
  })

  it("finds a Ukrainian unit fact after a preposition whose case the formatter cannot print, and none where it prints the right case", () => {
    expect(ukrainian('повернення коштів протягом <RepositoryFact name="refundWithdrawalDays" unit="day" />')).toHaveLength(1)
    expect(ukrainian('лише через до <RepositoryFact name="sessionCookieCacheSeconds" unit="second" />;')).toHaveLength(1)
    expect(ukrainian('повторити спробу через <RepositoryFact name="cliApiRetryAfterSeconds" unit="second" />')).toStrictEqual([])
    expect(ukrainian('з терміном дії <RepositoryFact name="cliApiBundleUrlTtlSeconds" unit="second" />')).toStrictEqual([])
  })

  it("puts no unit fact in German, Polish or Ukrainian content after a preposition whose case the formatter's nominative cannot print", () => {
    expect([
      ...contentFacts({ locale: I18N.SUPPORTED_LOCALE.DE_DE, patterns: GERMAN_UNIT_FACT_AFTER_PREPOSITION }),
      ...contentFacts({ locale: I18N.SUPPORTED_LOCALE.PL_PL, patterns: POLISH_UNIT_FACT_AFTER_PREPOSITION }),
      ...contentFacts({ locale: I18N.SUPPORTED_LOCALE.UK_UA, patterns: UKRAINIAN_UNIT_FACT_AFTER_PREPOSITION }),
    ]).toStrictEqual([])
  })
})
