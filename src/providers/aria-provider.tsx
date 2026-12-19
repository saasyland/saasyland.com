import { type JSX, type ReactNode, useCallback } from "react"

import { type NavigateOptions, type ToOptions, useRouter } from "@tanstack/react-router"
import { I18nProvider, RouterProvider } from "react-aria-components"

import { localizeHref } from "~/src/integrations/use-intl/i18n.paths"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

type AriaHref = ToOptions | string

type AriaRouterOptions = Omit<NavigateOptions, keyof ToOptions>

declare module "react-aria-components" {
  interface RouterConfig {
    href: AriaHref
    routerOptions: AriaRouterOptions
  }
}

export const AriaProvider = ({ children }: { readonly children: ReactNode }): JSX.Element => {
  const router = useRouter()
  const locale = getCurrentLocale()

  const navigate = useCallback(
    (href: AriaHref, routerOptions?: AriaRouterOptions) => {
      if (typeof href === "string") {
        void router.navigate({ ...routerOptions, href })

        return
      }

      void router.navigate({ ...routerOptions, ...href })
    },
    [router],
  )
  const useHref = useCallback(
    (href: AriaHref) => {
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
