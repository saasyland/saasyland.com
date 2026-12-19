import type { JSX, ReactNode } from "react"

import { useTranslations } from "use-intl/react"

import { isCountryCode } from "~/src/modules/_core/utils/country"

interface DataGridCountryCellProps {
  readonly country: string | undefined
  readonly fallback: ReactNode
}

export const DataGridCountryCell = ({ country, fallback }: DataGridCountryCellProps): JSX.Element => {
  const t = useTranslations("countries")

  if (isCountryCode(country)) {
    return <span className="text-sm text-foreground">{t(country)}</span>
  }

  return <span className="text-sm text-muted-foreground">{fallback}</span>
}
