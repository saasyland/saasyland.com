import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { LOCALIZED_TEXT } from "~/src/modules/_core/constants/localized-text"
import type { FormLanguagesState } from "~/src/modules/_core/types/form-languages-state"

import { useFormat } from "~/src/hooks/intl/use-format"

import { Button } from "~/src/presentation/components/shadcn/button"

export const FormLanguagesInvalid = ({ languages }: { readonly languages: FormLanguagesState }): JSX.Element | undefined => {
  const t = useTranslations()
  const format = useFormat()

  const invalid = languages.statuses.filter((status) => status.state === LOCALIZED_TEXT.STATE.INVALID && status.id !== languages.locale)

  const [first] = invalid
  if (first) {
    return (
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body-sm text-destructive" role="alert">
        {t("pages.admin.components.formLanguages.invalid", {
          count: invalid.length,
          languages: format.list(invalid.map((status) => t(`locales.${status.id}`))),
        })}
        <Button
          className="h-auto p-0 text-body-sm text-destructive underline underline-offset-4"
          onPress={() => {
            languages.showLocale(first.id)
          }}
          variant="link"
        >
          {t("pages.admin.components.formLanguages.showInvalid", { language: t(`locales.${first.id}`) })}
        </Button>
      </p>
    )
  }
}
