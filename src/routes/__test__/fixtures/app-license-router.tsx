import { createRoute } from "@tanstack/react-router"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { renderAppRoutes } from "~/src/routes/__test__/fixtures/app-router"
import { Route as AppRoute } from "~/src/routes/app"
import { Route as OverviewRoute } from "~/src/routes/app.index"
import { Route as LicenseRoute } from "~/src/routes/app.license"

import { ROUTES } from "~/src/routes"

export const renderApp = ({ locale = "en-US", path }: { readonly locale?: SupportedLocale; readonly path: string }) =>
  renderAppRoutes({
    locale,
    path,

    routesOf: (root) => {
      Object.assign(AppRoute.options, { getParentRoute: () => root, id: "/app", path: "/app" })
      Object.assign(OverviewRoute.options, { getParentRoute: () => AppRoute, id: "/", path: "/" })
      Object.assign(LicenseRoute.options, { getParentRoute: () => AppRoute, id: "/license", path: "/license" })
      const terms = createRoute({ component: () => <h1>Terms</h1>, getParentRoute: () => root, path: ROUTES.TERMS })
      const signIn = createRoute({ component: () => <h1>Sign in required</h1>, getParentRoute: () => root, path: ROUTES.AUTH.SIGN_IN })

      return [terms, signIn, AppRoute.addChildren([OverviewRoute, LicenseRoute])]
    },
  })
