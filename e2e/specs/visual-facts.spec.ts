import { COPY_MATRIX, visualName } from "~/e2e/data/visual"
import { test } from "~/e2e/fixtures/test"
import { expectRegion, fixCounts, openForScreenshots } from "~/e2e/fixtures/visual"
import { countedFacts, factsGrid } from "~/e2e/fixtures/visual-facts"
import { ROUTES } from "~/src/routes"

for (const target of COPY_MATRIX) {
  const { locale, viewport } = target

  test(`the landing page's facts grid in ${locale} at ${String(viewport.width)}px matches its approved screenshot`, async ({ page }) => {
    await openForScreenshots({ page, visit: { locale, path: ROUTES.HOME, viewport } })
    await fixCounts({ elements: countedFacts({ locale, page }), locale, page })
    await expectRegion({
      mask: countedFacts({ locale, page }),
      name: visualName({ locale, target: "facts", viewport }),
      page,
      region: factsGrid({ locale, page }),
    })
  })
}
