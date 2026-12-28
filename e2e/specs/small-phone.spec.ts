import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { LICENSE } from "~/src/modules/license/license.constants"

import { TEST_COURSE, TEST_PAID_LESSON, TEST_PREVIEW_LESSON, testLessonPath } from "~/e2e/data/courses"
import { SMALL_PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { sidewaysOverflow } from "~/e2e/fixtures/sideways-overflow"
import { expect, test } from "~/e2e/fixtures/test"
import { ROUTES } from "~/src/routes"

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
  `${ROUTES.AUTHORS.BASE}/piotr-borowiecki`,
  ROUTES.DOCS.INDEX,
  `${ROUTES.DOCS.INDEX}/conventions/performance/navigation`,
  `${ROUTES.DOCS.INDEX}/reference/package-scripts`,
  `${ROUTES.DOCS.INDEX}/features/authentication`,
  ROUTES.DOCS.PROJECT.CHANGELOG.INDEX,
  ROUTES.COURSES.INDEX,
  `${ROUTES.COURSES.INDEX}/${TEST_COURSE.slug}`,
  testLessonPath(TEST_PREVIEW_LESSON.slug),
  testLessonPath(TEST_PAID_LESSON.slug),
  ROUTES.AUTH.SIGN_IN,
  `${ROUTES.AUTH.SIGN_UP}?redirect=${ROUTES.APP.INDEX}%3Ftier%3D${LICENSE.TIER.COMPLETE}`,
  "/this-page-does-not-exist",
]

test.use({ hasTouch: true, isMobile: true, viewport: SMALL_PHONE_VIEWPORT })

for (const path of PAGES) {
  test(`${path} fits a ${SMALL_PHONE_VIEWPORT.width} px phone in every locale without scrolling sideways`, async ({ appPage, page }) => {
    const problems: string[] = []

    for (const locale of I18N.SUPPORTED_LOCALES) {
      await appPage.open(localizePathname({ locale, pathname: path }))
      await page.evaluate(async () => {
        await document.fonts.ready
      })

      const found = await sidewaysOverflow(page)
      problems.push(...found.map((element) => `${locale}: ${element}`))
    }

    expect(problems).toStrictEqual([])
  })
}
