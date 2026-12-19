import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { FieldDescription } from "~/src/presentation/components/shadcn/field"

interface CourseFieldSourceProps {
  readonly fieldId: string
  readonly lang: string | undefined
  readonly source: string | undefined
}

export const CourseFieldSource = ({ fieldId, lang, source = "" }: CourseFieldSourceProps): JSX.Element | undefined => {
  const t = useTranslations()

  if (lang === I18N.DEFAULT_LOCALE || source.trim() === "") {
    return
  }

  return (
    <FieldDescription className="line-clamp-3" id={`${fieldId}-source`}>
      <span className="font-medium text-foreground/80">
        {t("pages.admin.courses.fields.source", { language: t(`locales.${I18N.DEFAULT_LOCALE}`) })}
      </span>{" "}
      <span lang={I18N.DEFAULT_LOCALE}>{source}</span>
    </FieldDescription>
  )
}
