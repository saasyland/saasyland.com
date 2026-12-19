import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import { LICENSE_TIER } from "~/src/modules/license/license.constants"
import { ROUTES } from "~/src/routes"
import { TEST_COURSE, TEST_LESSONS, testLessonPath } from "~/e2e/data/courses"
import { SMALL_PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { sidewaysOverflow } from "~/e2e/fixtures/sideways-overflow"
import { expect, test } from "~/e2e/fixtures/test"

const [freeLesson, , paidLesson] = TEST_LESSONS

const PAGE_TIMEOUT_MS = 6_000

const PAGES = [
  ROUTES.HOME,
  ROUTES.FEATURES,
  ROUTES.TANSTACK_START,
  ROUTES.OPEN_SOURCE,
  ROUTES.AFFILIATES,
  ROUTES.PRIVACY,
  ROUTES.TERMS,
  ROUTES.REFUNDS,
  ROUTES.LICENCE,
  ROUTES.WITHDRAWAL,
  ROUTES.BLOG.INDEX,
  `${ROUTES.BLOG.INDEX}/vercel-vs-cloudflare`,
  `${ROUTES.AUTHORS}/piotr-borowiecki`,
  ROUTES.DOCS.INDEX,
  `${ROUTES.DOCS.INDEX}/conventions/performance/navigation`,
  `${ROUTES.DOCS.INDEX}/reference/package-scripts`,
  `${ROUTES.DOCS.INDEX}/features/authentication`,
  ROUTES.DOCS.PROJECT.CHANGELOG.INDEX,
  ROUTES.COURSES,
  `${ROUTES.COURSES}/${TEST_COURSE.slug}`,
  testLessonPath(freeLesson.slug),
  testLessonPath(paidLesson.slug),
  ROUTES.AUTH.SIGN_IN,
  `${ROUTES.AUTH.SIGN_UP}?${new URLSearchParams({ redirect: `${ROUTES.APP.INDEX}?tier=${LICENSE_TIER.COMPLETE}` }).toString()}`,
  "/this-page-does-not-exist",
]

test.use({ hasTouch: true, isMobile: true, viewport: SMALL_PHONE_VIEWPORT })

for (const path of PAGES) {
  test(`${path} fits a ${String(SMALL_PHONE_VIEWPORT.width)} px phone in every locale without scrolling sideways`, async ({ appPage, page }) => {
    test.setTimeout(Math.max(test.info().timeout, I18N.SUPPORTED_LOCALES.length * PAGE_TIMEOUT_MS))
    const problems: Record<string, string[]> = {}

    for (const locale of I18N.SUPPORTED_LOCALES) {
      await appPage.open(localizePathname({ locale, pathname: path }))
      await page.evaluate(async () => {
        await document.fonts.ready
      })
      const found = await sidewaysOverflow(page)
      if (found.length > 0) {
        problems[locale] = found
      }
    }

    expect(problems).toStrictEqual({})
  })
}
