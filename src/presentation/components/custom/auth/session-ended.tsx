import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { Info } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { deLocalizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { ADMIN_NAVIGATION, APP_NAVIGATION } from "~/src/data/navigation"

import { Alert, AlertTitle } from "~/src/presentation/components/shadcn/alert"

const SIGNED_IN_PAGES = [...APP_NAVIGATION, ...ADMIN_NAVIGATION.flatMap(({ items }) => items)]

const QUERY_OR_HASH = /[?#]/u

const route = getRouteApi("/auth/sign-in")

export const SessionEnded = (): JSX.Element => {
  const t = useTranslations()

  const { redirect = "" } = route.useSearch()

  const [pathname = ""] = redirect.split(QUERY_OR_HASH)
  const page = SIGNED_IN_PAGES.find(({ to }) => to === deLocalizePathname(pathname))

  return (
    <Alert role="note">
      <Info aria-hidden />
      <AlertTitle className="text-body-sm font-normal">
        <output>{page ? t("pages.auth.sign-in.sessionEndedTo", { page: t(page.label) }) : t("pages.auth.sign-in.sessionEnded")}</output>
      </AlertTitle>
    </Alert>
  )
}
