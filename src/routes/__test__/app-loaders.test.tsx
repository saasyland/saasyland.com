import { renderToString } from "react-dom/server"

import { RouterProvider } from "@tanstack/react-router"
import { describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { catalogueQuery } from "~/src/modules/course/use-cases/get-catalogue"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"
import { recentOrdersQuery } from "~/src/modules/order/use-cases/get-current-orders"
import { getActiveSessionsQuery } from "~/src/modules/session/use-cases/get-active-sessions"

import { openPage } from "~/src/lib/testing/lib/page"

import { ROUTES } from "~/src/routes"

describe("customer workspace loaders", () => {
  it("stops a visitor before any account data loads", async () => {
    const router = await openPage({ path: ROUTES.APP.INDEX })
    const { queryClient } = router.options.context

    expect(router.state.matches).toStrictEqual([])
    expect(queryClient.getQueryState(currentLicenseQuery.queryKey)).toBeUndefined()
    expect(queryClient.getQueryState(recentOrdersQuery.queryKey)).toBeUndefined()
  })

  it("reads for the overview only what it shows", async () => {
    const router = await openPage({ account: {}, path: ROUTES.APP.INDEX })
    const { queryClient } = router.options.context

    expect(queryClient.getQueryData(currentLicenseQuery.queryKey)).toStrictEqual({ license: undefined })
    expect(queryClient.getQueryState(recentOrdersQuery.queryKey)).toBeDefined()
    expect(queryClient.getQueryState(catalogueQuery({ locale: I18N.DEFAULT_LOCALE }).queryKey)).toBeUndefined()
    expect(queryClient.getQueryState(getActiveSessionsQuery.queryKey)).toBeUndefined()
  })

  it("reads for the settings only what they show", async () => {
    const router = await openPage({ account: {}, path: ROUTES.APP.SETTINGS.INDEX })
    const { queryClient } = router.options.context

    expect(queryClient.getQueryData(getActiveSessionsQuery.queryKey)).toStrictEqual([])
    expect(queryClient.getQueryState(recentOrdersQuery.queryKey)).toBeUndefined()
  })
})

describe("the customer workspace in the server's HTML", () => {
  it.each([AUTH.ROLE.ADMIN, AUTH.ROLE.EDITOR])("links the admin console for the role %s", async (role) => {
    const router = await openPage({ account: { role }, path: ROUTES.APP.INDEX })

    expect(renderToString(<RouterProvider router={router} />)).toContain(`href="${ROUTES.ADMIN.INDEX}"`)
  })

  it("leaves the admin console out for a customer", async () => {
    const router = await openPage({ account: { role: AUTH.ROLE.CUSTOMER }, path: ROUTES.APP.INDEX })

    expect(renderToString(<RouterProvider router={router} />)).not.toContain(`href="${ROUTES.ADMIN.INDEX}"`)
  })
})
