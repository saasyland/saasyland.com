import type { Locator, Page } from "@playwright/test"

import type { VisualLocale } from "~/e2e/data/visual"
import { sectionWith } from "~/e2e/fixtures/visual"
import germanProof from "~/messages/de-DE/pages.landing.proof.json" with { type: "json" }
import englishProof from "~/messages/en-US/pages.landing.proof.json" with { type: "json" }
import polishProof from "~/messages/pl-PL/pages.landing.proof.json" with { type: "json" }

const PROOF = { "de-DE": germanProof, "en-US": englishProof, "pl-PL": polishProof } as const satisfies Record<
  VisualLocale,
  typeof englishProof
>

const COUNTED_FACTS = ["admin", "components", "stars", "tests"] as const

const COUNTED_NOTES = ["tests"] as const

export const factsGrid = ({ locale, page }: { readonly locale: VisualLocale; readonly page: Page }): Locator =>
  sectionWith({ content: page.getByText(PROOF[locale].facts.stars.label, { exact: true }), page })

export const countedFacts = ({ locale, page }: { readonly locale: VisualLocale; readonly page: Page }): Locator[] => {
  const labels = PROOF[locale].facts
  const factOf = (key: keyof typeof labels): Locator =>
    factsGrid({ locale, page })
      .locator("dl > div")
      .filter({ has: page.getByText(labels[key].label, { exact: true }) })

  return [
    ...COUNTED_FACTS.map((key) => factOf(key).getByRole("definition").first()),
    ...COUNTED_NOTES.map((key) => factOf(key).getByRole("definition").last()),
  ]
}
