import { type JSX, type ReactNode, useCallback } from "react"

import type { RouterOptions } from "@react-types/shared"
import { useNavigate } from "@tanstack/react-router"
import { I18nProvider, RouterProvider } from "react-aria-components"

import { localizeHref } from "~/src/integrations/use-intl/i18n.paths"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

export const AriaProvider = ({ children }: { readonly children: ReactNode }): JSX.Element => {
  const navigateRoute = useNavigate()
  const locale = getCurrentLocale()

  const navigate = useCallback(
    (href: string, routerOptions?: RouterOptions) => {
      void navigateRoute({ ...routerOptions, href })
    },
    [navigateRoute],
  )
  const useHref = useCallback((href: string) => localizeHref({ href, locale }), [locale])

  return (
    <I18nProvider locale={locale}>
      <RouterProvider navigate={navigate} useHref={useHref}>
        {children}
      </RouterProvider>
    </I18nProvider>
  )
}
