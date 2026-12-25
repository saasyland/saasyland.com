import type { JSX } from "react"

import { useFormatter, useTranslations } from "use-intl/react"

import { LOCALE_STATE } from "~/src/modules/_core/constants/locale"

import type { FormLocale } from "~/src/hooks/use-form-locale"

import { Button } from "~/src/presentation/components/shadcn/button"

export const FormLanguagesInvalid = ({ languages }: { readonly languages: FormLocale }): JSX.Element | undefined => {
  const t = useTranslations()
  const format = useFormatter()

  const invalid = languages.statuses.filter((status) => status.state === LOCALE_STATE.INVALID && status.id !== languages.locale)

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
            languages.setLocale(first.id)
          }}
          variant="link"
        >
          {t("pages.admin.components.formLanguages.showInvalid", { language: t(`locales.${first.id}`) })}
        </Button>
      </p>
    )
  }
}
