import type { JSX, ReactNode } from "react"

import { useTranslations } from "use-intl/react"

import type { CountryCode } from "~/src/modules/_core/constants/country"

type DataGridCountryCellProps =
  | { readonly country: CountryCode; readonly fallback?: never }
  | { readonly country: CountryCode | undefined; readonly fallback: ReactNode }

export const DataGridCountryCell = ({ country, fallback }: DataGridCountryCellProps): JSX.Element => {
  const t = useTranslations("countries")

  if (country === undefined) {
    return <span className="text-sm text-muted-foreground">{fallback}</span>
  }

  return <span className="text-sm text-foreground">{t(country)}</span>
}
