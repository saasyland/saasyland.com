import type { JSX, ReactNode } from "react"

import { useTranslations } from "use-intl/react"

import type { CellLabel } from "~/src/lib/docs/repository-tables"

const CODE_TAGS = { code: (chunks: ReactNode): JSX.Element => <code>{chunks}</code> }

export const CellValueLabel = ({ label, namespace, values }: CellLabel): JSX.Element => {
  const t = useTranslations(namespace)

  return <>{t.rich(label, { ...values, ...CODE_TAGS })}</>
}
