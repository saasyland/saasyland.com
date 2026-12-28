import type { JSX } from "react"

import { Outlet, createFileRoute, useMatches } from "@tanstack/react-router"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"

import { BackToTop } from "~/src/presentation/components/custom/navigation/back-to-top"
import { Navigation } from "~/src/presentation/components/custom/navigation/navigation"

const PAINT_AFTER_HEADER = { blocking: "render", href: `#${ELEMENT_IDS.SITE_HEADER}`, rel: "expect" } as const

const SiteLayout = (): JSX.Element => {
  const isDark = useMatches({ select: (matches) => matches.some(({ staticData }) => staticData.dark === true) })

  return (
    <div className={cn("relative isolate min-h-svh bg-background text-foreground", { dark: isDark })}>
      <Navigation />
      <Outlet />
      <BackToTop />
    </div>
  )
}

export const Route = createFileRoute("/_site")({
  component: SiteLayout,
  head: () => ({ links: [PAINT_AFTER_HEADER] }),
})
