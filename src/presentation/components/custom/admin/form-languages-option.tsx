import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { LocalizedText } from "~/src/modules/_core/types/localized-text"

import { FormLanguagesStateIcon } from "~/src/presentation/components/custom/admin/form-languages-state-icon"

export const FormLanguagesOption = ({ status }: { readonly status: LocalizedText["localeStatus"] }): JSX.Element => {
  const t = useTranslations()

  return (
    <span className="flex min-w-0 flex-1 items-center gap-2">
      <FormLanguagesStateIcon state={status.state} /> <span className="min-w-0 truncate">{t(`locales.${status.id}`)}</span>{" "}
      <span className="ml-auto shrink-0 font-mono text-spec text-muted-foreground">{status.id}</span>
    </span>
  )
}
