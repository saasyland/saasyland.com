import { ROUTES } from "../../src/routes"
import { COPY_MATRIX, visualName } from "../data/visual"
import { test } from "../fixtures/test"
import { expectRegion, fixCounts, openForScreenshots } from "../fixtures/visual"
import { countedFacts, factsGrid } from "../fixtures/visual-facts"

for (const target of COPY_MATRIX) {
  const { locale, viewport } = target

  test(`the landing page's facts grid in ${locale} at ${String(viewport.width)}px matches its approved screenshot`, async ({ page }) => {
    await openForScreenshots(page, { locale, path: ROUTES.HOME, viewport })
    await fixCounts(page, locale, countedFacts(page, locale))
    await expectRegion(page, factsGrid(page, locale), visualName("facts", target), countedFacts(page, locale))
  })
}
