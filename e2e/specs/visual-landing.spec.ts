import germanLanding from "~/messages/de-DE/pages.landing.json" with { type: "json" }
import englishLanding from "~/messages/en-US/pages.landing.json" with { type: "json" }
import polishLanding from "~/messages/pl-PL/pages.landing.json" with { type: "json" }
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"
import { APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"
import { COPY_MATRIX, type VisualLocale, visualName } from "~/e2e/data/visual"
import { test } from "~/e2e/fixtures/test"
import { expectRegion, fixCounts, openForScreenshots, sectionWith } from "~/e2e/fixtures/visual"
import { countedFacts } from "~/e2e/fixtures/visual-facts"

const LANDING = { "de-DE": germanLanding, "en-US": englishLanding, "pl-PL": polishLanding } as const satisfies Record<
  VisualLocale,
  typeof englishLanding
>

for (const target of COPY_MATRIX) {
  const { locale, viewport } = target

  test(`the landing page, its header and its footer in ${locale} at ${String(viewport.width)}px match their approved screenshots`, async ({
    page,
  }) => {
    await openForScreenshots({ page, visit: { locale, path: ROUTES.HOME, viewport } })
    await fixCounts({ page, locale, elements: countedFacts({ page, locale }) })
    const copy = LANDING[locale]
    const footer = page.getByRole("contentinfo")

    await expectRegion({ page, region: page.getByRole("banner"), name: visualName({ locale, target: "header", viewport }) })
    await expectRegion({ page, region: page.locator(`#${MARKETING_SECTION_IDS.FLOOR}`), name: visualName({ locale, target: "hero", viewport }) })
    await expectRegion({ page, region: page.locator(`#${MARKETING_SECTION_IDS.PRICING}`), name: visualName({ locale, target: "pricing", viewport }) })
    await expectRegion({ page, region: sectionWith({ page, content: page.getByRole("heading", { level: 2, name: copy.cases.title }) }), name: visualName({ locale, target: "cases", viewport }) })
    await expectRegion({ page, region: page.locator(`#${MARKETING_SECTION_IDS.MANIFESTO}`), name: visualName({ locale, target: "manifesto", viewport }) })
    await expectRegion({ page, region: page.locator(`#${MARKETING_SECTION_IDS.GATE}`), name: visualName({ locale, target: "closing", viewport }) })
    await expectRegion({ page, region: footer, name: visualName({ locale, target: "footer", viewport }), mask: [footer.locator("p").filter({ has: page.getByText(APP_NAME, { exact: true }) })] })
  })
}
