import { describe, expect, it } from "vite-plus/test"

import type { Auth } from "~/src/integrations/better-auth/auth.types"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import type { Testing } from "~/src/modules/_core/types/testing"

import { createPage } from "~/src/lib/testing/lib/page"

import { ROUTES } from "~/src/routes"

const OTHER_SITE = "https://elsewhere.example/app"

const hrefFrom = ({ search, ...page }: Testing["page"] & { readonly search?: Auth["authSearch"] }): string =>
  createPage(page).buildLocation({ search: { ...search }, to: ROUTES.AUTH.CALLBACK }).publicHref

describe("the redirect in the address of a page", () => {
  it.each([
    { path: ROUTES.ADMIN.SETTINGS },
    { path: ROUTES.APP.LICENSE },
    { path: ROUTES.APP.SETTINGS.INDEX },
    { path: ROUTES.AUTH.SIGN_IN },
    { path: `${ROUTES.COURSES.INDEX}/masterclass/welcome` },
  ])("is kept at $path for a page of the site and left out for another site", ({ path }) => {
    const router = createPage({ path })
    const searchFor = (redirect: string): unknown => router.matchRoutes(path, { redirect }).findLast(Boolean)?.search

    expect(searchFor(ROUTES.APP.INDEX)).toHaveProperty("redirect", ROUTES.APP.INDEX)
    expect(searchFor(OTHER_SITE)).not.toHaveProperty("redirect", OTHER_SITE)
  })
})

describe("a link to a sign-in page", () => {
  it.each([ROUTES.AUTH.SIGN_IN, ROUTES.APP.SETTINGS.INDEX, `${ROUTES.COURSES.INDEX}/masterclass/welcome`])(
    "keeps the redirect of %s, in the visitor's locale",
    (path) => {
      const locale = I18N.SUPPORTED_LOCALE.PL_PL

      expect(hrefFrom({ locale, path: `${path}?redirect=%2Fpl-PL%2Fapp` })).toBe("/pl-PL/auth/callback?redirect=%2Fpl-PL%2Fapp")
    },
  )

  it("takes the redirect that the link names before the one of the page", () => {
    expect(hrefFrom({ path: `${ROUTES.AUTH.SIGN_IN}?redirect=%2Fapp`, search: { redirect: ROUTES.COURSES.INDEX } })).toBe(
      `${ROUTES.AUTH.CALLBACK}?redirect=%2Fcourses`,
    )
  })

  it("drops a redirect that would leave the site", () => {
    expect(hrefFrom({ path: `${ROUTES.AUTH.SIGN_IN}?redirect=%2F%2Fevil.example` })).toBe(ROUTES.AUTH.CALLBACK)
  })
})
