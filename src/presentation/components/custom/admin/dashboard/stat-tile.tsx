import type { JSX, PropsWithChildren } from "react"

import { Link } from "@tanstack/react-router"
import type { LucideIcon } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/lib/cn"

import { DASHBOARD_STAT_TILE_CLASS } from "~/src/presentation/components/custom/admin/dashboard/dashboard-styles"

interface StatTileProps {
  readonly icon: LucideIcon
  readonly label: string
  readonly to: string
}

export const StatTile = ({ children, icon: Icon, label, to }: PropsWithChildren<StatTileProps>): JSX.Element => {
  const t = useTranslations()

  return (
    <div className={cn(DASHBOARD_STAT_TILE_CLASS, "transition-colors duration-200 ease-exp has-[a:hover]:bg-muted/40")}>
      <dt className="flex items-start justify-between gap-3 text-body-sm text-muted-foreground transition-colors duration-200 ease-exp group-has-[a:hover]/stat:text-foreground">
        <Link
          className="rounded-sm outline-none after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          to={to}
        >
          {t(label)}
        </Link>
        <span
          aria-hidden
          className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted-foreground"
        >
          <Icon className="size-4" strokeWidth={1.75} />
        </span>
      </dt>
      {children}
    </div>
  )
}
