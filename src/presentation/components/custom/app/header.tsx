import type { JSX } from "react"

import { Link, useLocation } from "@tanstack/react-router"
import { ArrowUpRight } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { APP_NAVIGATION } from "~/src/modules/_core/constants/app-navigation"

import { SidebarTrigger } from "~/src/presentation/components/shadcn/sidebar"

import { AppCommandPalette } from "~/src/presentation/components/custom/app/app-command-palette"
import { KeyboardShortcutsListener } from "~/src/presentation/components/custom/keyboard-shortcuts/keyboard-shortcuts-listener"

import { ROUTES } from "~/src/routes"

export const AppHeader = (): JSX.Element => {
  const t = useTranslations()
  const pathname = useLocation({ select: (location) => location.pathname })
  const current =
    APP_NAVIGATION.PAGES.find((item) => item.to === pathname) ?? APP_NAVIGATION.PAGES.find((item) => item.to === ROUTES.APP.INDEX)

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-background/80 px-3 backdrop-blur-xl md:px-5">
      <div className="flex min-w-0 items-center gap-2">
        <SidebarTrigger className="-ml-1 text-muted-foreground" />
        <span aria-hidden className="h-4 w-px bg-border" />
        <span className="truncate text-body-sm font-medium">{current && t(current.label)}</span>
      </div>
      <div className="flex shrink-0 items-center gap-4">
        <Link
          className="flex items-center gap-1 rounded-sm text-body-sm text-muted-foreground transition-colors duration-200 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          to={ROUTES.HOME}
        >
          {t("auth.layout.website")}
          <ArrowUpRight aria-hidden className="size-4" strokeWidth={1.5} />
        </Link>
        <AppCommandPalette />
        <KeyboardShortcutsListener />
      </div>
    </header>
  )
}
