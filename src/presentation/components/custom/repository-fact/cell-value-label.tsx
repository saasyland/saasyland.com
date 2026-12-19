import type { JSX } from "react"

import type { TranslationValues } from "use-intl"
import { useTranslations } from "use-intl/react"

export interface CellLabel {
  readonly label: string
  readonly values?: TranslationValues
}

export const CellValueLabel = ({ label, values }: CellLabel): JSX.Element => {
  const t = useTranslations()

  return <>{t.rich(label, { ...values, code: (chunks) => <code>{chunks}</code> })}</>
}
