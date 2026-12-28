import type { JSX, ReactNode } from "react"

import { useTranslations } from "use-intl/react"

import type { RepositoryFacts } from "~/src/modules/_core/types/repository-facts"

const CODE_TAGS = { code: (chunks: ReactNode): JSX.Element => <code>{chunks}</code> }

export const CellValueLabel = ({ label, namespace, values }: RepositoryFacts["cellLabel"]): JSX.Element => {
  const t = useTranslations(namespace)

  return <>{t.rich(label, { ...values, ...CODE_TAGS })}</>
}
