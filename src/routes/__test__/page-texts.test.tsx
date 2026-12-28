import { describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { polarProductsQuery } from "~/src/integrations/polar/polar.products"
import { testTranslator } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { buildTitle } from "~/src/lib/seo/seo"
import { createPage, leafMatch } from "~/src/lib/testing/lib/page"

import { ROUTES } from "~/src/routes"

const texts = vi.hoisted(() => Promise.withResolvers<undefined>())

vi.mock(import("~/src/integrations/use-intl/i18n.loaders"), async (importOriginal) => {
  const { MESSAGE_LOADERS } = await importOriginal()
  const loaders = Object.entries(MESSAGE_LOADERS).map(([path, load]) => {
    const loadLate = async () => {
      await texts.promise

      return load()
    }

    return [path, loadLate] as const
  })

  return { MESSAGE_LOADERS: Object.fromEntries(loaders) }
})

describe("the texts of a page", () => {
  it("asks for a page's data without waiting for its texts, and opens the page once both are there", async () => {
    const loadProducts = vi.spyOn(polarProductsQuery, "queryFn")
    const router = createPage({ account: { role: AUTH.ROLE.ADMIN }, path: ROUTES.ADMIN.PRODUCTS })
    const opened = router.load()

    await vi.waitFor(() => {
      expect(loadProducts).toHaveBeenCalledOnce()
    })

    expect(router.options.context.queryClient.isFetching({ queryKey: I18N.MESSAGES.QUERY_KEY })).toBeGreaterThan(0)

    texts.resolve(undefined)
    await opened

    const t = testTranslator({ locale: I18N.DEFAULT_LOCALE, namespace: NAMESPACES.PAGES.ADMIN.PRODUCTS })

    expect(leafMatch(router).meta).toContainEqual({ title: buildTitle({ locale: I18N.DEFAULT_LOCALE, title: t("metadata.title") }) })
  })
})
