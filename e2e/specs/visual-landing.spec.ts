import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"

import { COPY_MATRIX, visualName } from "~/e2e/data/visual"
import type { E2e } from "~/e2e/e2e.types"
import { test } from "~/e2e/fixtures/test"
import { expectRegion, fixCounts, openForScreenshots, sectionWith } from "~/e2e/fixtures/visual"
import { countedFacts } from "~/e2e/fixtures/visual-facts"
import germanLanding from "~/messages/de-DE/pages.landing.json" with { type: "json" }
import englishLanding from "~/messages/en-US/pages.landing.json" with { type: "json" }
import polishLanding from "~/messages/pl-PL/pages.landing.json" with { type: "json" }
import { APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const LANDING = {
  [I18N.SUPPORTED_LOCALE.DE_DE]: germanLanding,
  [I18N.SUPPORTED_LOCALE.EN_US]: englishLanding,
  [I18N.SUPPORTED_LOCALE.PL_PL]: polishLanding,
} as const satisfies Record<E2e["visualLocale"], typeof englishLanding>

for (const target of COPY_MATRIX) {
  const { locale, viewport } = target

  test(`the landing page, its header and its footer in ${locale} at ${viewport.width}px match their approved screenshots`, async ({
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
      region: page.locator(`#${ELEMENT_IDS.MARKETING_SECTION.FLOOR}`),
    })
    await expectRegion({
      name: visualName({ locale, target: "pricing", viewport }),
      page,
      region: page.locator(`#${ELEMENT_IDS.MARKETING_SECTION.PRICING}`),
    })
    await expectRegion({
      name: visualName({ locale, target: "cases", viewport }),
      page,
      region: sectionWith({ content: page.getByRole("heading", { level: 2, name: copy.cases.title }), page }),
    })
    await expectRegion({
      name: visualName({ locale, target: "manifesto", viewport }),
      page,
      region: page.locator(`#${ELEMENT_IDS.MARKETING_SECTION.MANIFESTO}`),
    })
    await expectRegion({
      name: visualName({ locale, target: "closing", viewport }),
      page,
      region: page.locator(`#${ELEMENT_IDS.MARKETING_SECTION.GATE}`),
    })
    await expectRegion({
      mask: [footer.locator("p").filter({ has: page.getByText(APP_NAME, { exact: true }) })],
      name: visualName({ locale, target: "footer", viewport }),
      page,
      region: footer,
    })
  })
}
