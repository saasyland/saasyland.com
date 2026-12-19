import { type JSX, type ReactNode, useCallback } from "react"

import { useRouter } from "@tanstack/react-router"
import { I18nProvider, type RouterConfig, RouterProvider } from "react-aria-components"

import { localizeHref } from "~/src/integrations/use-intl/i18n.paths"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

export const AriaProvider = ({ children }: { readonly children: ReactNode }): JSX.Element => {
  const router = useRouter()
  const locale = getCurrentLocale()

  const navigate = useCallback(
    (href: RouterConfig["href"], routerOptions?: RouterConfig["routerOptions"]) => {
      if (typeof href === "string") {
        void router.navigate({ ...routerOptions, href })

        return
      }

      void router.navigate({ ...routerOptions, ...href })
    },
    [router],
  )
  const useHref = useCallback(
    (href: RouterConfig["href"]) => {
      if (typeof href === "string") {
        return localizeHref({ href, locale })
      }

      return router.buildLocation(href).publicHref
    },
    [locale, router],
  )

  return (
    <I18nProvider locale={locale}>
      <RouterProvider navigate={navigate} useHref={useHref}>
        {children}
      </RouterProvider>
    </I18nProvider>
  )
}
