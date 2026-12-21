import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { COPY_MATRIX, type VisualLocale, visualName } from "~/e2e/data/visual"
import { test } from "~/e2e/fixtures/test"
import { expectRegion, fixCounts, openForScreenshots, sectionWith } from "~/e2e/fixtures/visual"
import { countedFacts } from "~/e2e/fixtures/visual-facts"
import germanLanding from "~/messages/de-DE/pages.landing.json" with { type: "json" }
import englishLanding from "~/messages/en-US/pages.landing.json" with { type: "json" }
import polishLanding from "~/messages/pl-PL/pages.landing.json" with { type: "json" }
import { APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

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
    await fixCounts({ elements: countedFacts({ locale, page }), locale, page })
    const copy = LANDING[locale]
    const footer = page.getByRole("contentinfo")

    await expectRegion({ name: visualName({ locale, target: "header", viewport }), page, region: page.getByRole("banner") })
    await expectRegion({
      name: visualName({ locale, target: "hero", viewport }),
      page,
      region: page.locator(`#${MARKETING_SECTION_IDS.FLOOR}`),
    })
    await expectRegion({
      name: visualName({ locale, target: "pricing", viewport }),
      page,
      region: page.locator(`#${MARKETING_SECTION_IDS.PRICING}`),
    })
    await expectRegion({
      name: visualName({ locale, target: "cases", viewport }),
      page,
      region: sectionWith({ content: page.getByRole("heading", { level: 2, name: copy.cases.title }), page }),
    })
    await expectRegion({
      name: visualName({ locale, target: "manifesto", viewport }),
      page,
      region: page.locator(`#${MARKETING_SECTION_IDS.MANIFESTO}`),
    })
    await expectRegion({
      name: visualName({ locale, target: "closing", viewport }),
      page,
      region: page.locator(`#${MARKETING_SECTION_IDS.GATE}`),
    })
    await expectRegion({
      mask: [footer.locator("p").filter({ has: page.getByText(APP_NAME, { exact: true }) })],
      name: visualName({ locale, target: "footer", viewport }),
      page,
      region: footer,
    })
  })
}
