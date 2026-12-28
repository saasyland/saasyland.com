import type { JSX, PropsWithChildren } from "react"

import { Languages } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { LOCALIZED_TEXT } from "~/src/modules/_core/constants/localized-text"
import type { FormLanguagesState } from "~/src/modules/_core/types/form-languages-state"

import { FormLanguagesInvalid } from "~/src/presentation/components/custom/admin/form-languages-invalid"
import { FormLanguagesPicker } from "~/src/presentation/components/custom/admin/form-languages-picker"

export const FormLanguages = ({ children, languages }: PropsWithChildren<{ readonly languages: FormLanguagesState }>): JSX.Element => {
  const t = useTranslations("pages.admin.components.formLanguages")

  const complete = languages.statuses.filter((status) => status.state === LOCALIZED_TEXT.STATE.COMPLETE).length

  return (
    <div className="flex flex-col gap-2">
      <div className="@container rounded-lg border border-border bg-muted/40 p-2">
        <div className="flex flex-col gap-2 @xl:flex-row @xl:items-center @xl:gap-3">
          <span className="flex min-w-0 flex-1 items-center gap-2">
            <Languages aria-hidden className="ml-1 size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
            <FormLanguagesPicker languages={languages} />
          </span>
          <span className="flex items-center justify-between gap-3 pl-1">
            <span className="text-spec text-muted-foreground tabular-nums">
              {t("progress", { complete, total: languages.statuses.length })}
            </span>
            {children}
          </span>
        </div>
      </div>
      <FormLanguagesInvalid languages={languages} />
    </div>
  )
}
