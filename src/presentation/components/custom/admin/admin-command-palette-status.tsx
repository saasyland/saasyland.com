import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

interface AdminCommandPaletteStatusProps {
  readonly count: number
  readonly isSearching: boolean
  readonly query: string
}

export const AdminCommandPaletteStatus = ({ count, isSearching, query }: AdminCommandPaletteStatusProps): JSX.Element => {
  const t = useTranslations("components.custom.command-palette")
  const results = query.trim().length === 0 ? "" : t("results", { count })

  return (
    <p aria-live="polite" className="sr-only">
      {isSearching ? t("searching") : results}
    </p>
  )
}
