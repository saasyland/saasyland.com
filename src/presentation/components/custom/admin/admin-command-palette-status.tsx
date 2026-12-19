import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import { cn } from "~/src/lib/cn"

interface AdminCommandPaletteStatusProps extends Omit<ComponentProps<"p">, "children"> {
  readonly count: number
  readonly isSearching: boolean
  readonly query: string
}

export const AdminCommandPaletteStatus = ({
  className,
  count,
  isSearching,
  query,
  ...props
}: AdminCommandPaletteStatusProps): JSX.Element => {
  const t = useTranslations("components.custom.command-palette")

  return (
    <p aria-live="polite" className={cn("sr-only", className)} {...props}>
      {isSearching && t("searching")}
      {!isSearching && query.trim().length > 0 && t("results", { count })}
    </p>
  )
}
