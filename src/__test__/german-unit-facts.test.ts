import { globSync, readFileSync } from "node:fs"
import { expect, it } from "vite-plus/test"

const DATIVE_PREPOSITIONS = ["aus", "bei", "binnen", "in", "mit", "nach", "seit", "von", "vor", "zu"] as const
const DAY_FACT_AFTER_DATIVE = new RegExp(
  String.raw`\b(?:${DATIVE_PREPOSITIONS.join("|")})(?:\s+(?:weniger|mehr)\s+als)?\s+<RepositoryFact\b[^>]*\bunit="day"[^>]*/>`,
  "giu",
)
const GERMAN_CONTENT = globSync("content/**/*.de-DE.mdx")

const dativeDayFacts = (text: string): string[] => text.match(DAY_FACT_AFTER_DATIVE) ?? []

it("finds a day fact after a preposition that takes the dative, and none after a verb that takes the nominative", () => {
  expect(dativeDayFacts('innerhalb von <RepositoryFact name="refundWithdrawalDays" unit="day" /> zurück')).toHaveLength(1)
  expect(dativeDayFacts('vor weniger als <RepositoryFact name="minimumReleaseAgeDays" unit="day" /> veröffentlicht')).toHaveLength(1)
  expect(dativeDayFacts('die Frist beträgt <RepositoryFact name="refundWithdrawalDays" unit="day" />')).toStrictEqual([])
})

it("puts no day fact in German content where the dative needs Tagen, since the formatter prints the nominative Tage", () => {
  expect(GERMAN_CONTENT.flatMap((file) => dativeDayFacts(readFileSync(file, "utf8")).map((fact) => `${file}: ${fact}`))).toStrictEqual([])
})
