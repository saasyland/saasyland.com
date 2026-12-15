import type { JSX } from "react"

import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { APP_PHONE_NAVIGATION } from "~/src/presentation/components/custom/app/app-pending"

import { ROUTES } from "~/src/routes"

export const AppBottomNavigation = (): JSX.Element => {
  const t = useTranslations()

  return (
    <nav
      aria-label={t("pages.app.sidebar.navigation.sections")}
      className="shrink-0 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid auto-cols-fr grid-flow-col">
        {APP_PHONE_NAVIGATION.map((entry) => (
          <li key={entry.to}>
            <Link
              activeOptions={{ exact: entry.to === ROUTES.APP.INDEX }}
              className="flex h-14 flex-col items-center justify-center gap-1 px-1 text-label text-muted-foreground transition-colors duration-200 ease-exp outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-[status=active]:text-foreground"
              to={entry.to}
            >
              <entry.icon aria-hidden className="size-5 in-data-[status=active]:text-ring" strokeWidth={1.5} />
              <span className="max-w-full truncate">{t(entry.label)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
