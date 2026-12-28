import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import type { LocalizedText } from "~/src/modules/_core/types/localized-text"

import { FieldDescription } from "~/src/presentation/components/shadcn/field"

interface LocalizedFieldSourceProps extends Readonly<Pick<ComponentProps<"input">, "lang">> {
  readonly fieldId: string
  readonly source: LocalizedText["localizedText"]
}

export const LocalizedFieldSource = ({ fieldId, lang, source }: LocalizedFieldSourceProps): JSX.Element | undefined => {
  const t = useTranslations()
  const text = source[I18N.DEFAULT_LOCALE] ?? ""

  if (lang === I18N.DEFAULT_LOCALE || text.trim().length === 0) {
    return
  }

  return (
    <FieldDescription className="line-clamp-3" id={`${fieldId}-source`}>
      <span className="font-medium text-foreground/80">
        {t("pages.admin.components.formLanguages.source", { language: t(`locales.${I18N.DEFAULT_LOCALE}`) })}
      </span>{" "}
      <span lang={I18N.DEFAULT_LOCALE}>{text}</span>
    </FieldDescription>
  )
}
