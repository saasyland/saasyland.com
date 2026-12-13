import type { Locator, Page } from "@playwright/test"

import germanProof from "~/messages/de-DE/pages.landing.proof.json" with { type: "json" }
import englishProof from "~/messages/en-US/pages.landing.proof.json" with { type: "json" }
import polishProof from "~/messages/pl-PL/pages.landing.proof.json" with { type: "json" }
import type { VisualLocale } from "~/e2e/data/visual"
import { sectionWith } from "~/e2e/fixtures/visual"

const PROOF = { "de-DE": germanProof, "en-US": englishProof, "pl-PL": polishProof } as const satisfies Record<VisualLocale, typeof englishProof>

const COUNTED_FACTS = ["admin", "components", "stars", "tests"] as const

const COUNTED_NOTES = ["tests"] as const

export const factsGrid = (page: Page, locale: VisualLocale): Locator =>
  sectionWith(page, page.getByText(PROOF[locale].facts.stars.label, { exact: true }))

export const countedFacts = (page: Page, locale: VisualLocale): Locator[] => {
  const labels = PROOF[locale].facts
  const factOf = (key: keyof typeof labels): Locator =>
    factsGrid(page, locale).locator("dl > div").filter({ has: page.getByText(labels[key].label, { exact: true }) })

  return [
    ...COUNTED_FACTS.map((key) => factOf(key).getByRole("definition").first()),
    ...COUNTED_NOTES.map((key) => factOf(key).getByRole("definition").last()),
  ]
}
