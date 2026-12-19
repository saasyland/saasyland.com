import type { FunctionComponent, JSX, ReactNode } from "react"

import { useTranslations } from "use-intl/react"

import type { StringField } from "~/src/integrations/tanstack-form/form.fields"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { CourseTextAreaField } from "~/src/presentation/components/custom/admin/courses/course-text-area-field"
import { CourseTextField } from "~/src/presentation/components/custom/admin/courses/course-text-field"

interface CourseTranslationFieldProps<TText extends string> {
  readonly form: {
    readonly Field: FunctionComponent<{
      readonly children: (field: StringField) => ReactNode
      readonly name: `${NoInfer<TText>}.${SupportedLocale}`
    }>
  }
  readonly language: SupportedLocale
  readonly text: TText
}

export const CourseTranslationField = <TText extends string>({ form, language, text }: CourseTranslationFieldProps<TText>): JSX.Element => {
  const t = useTranslations("locales")
  const TextField = text === "title" ? CourseTextField : CourseTextAreaField

  return (
    <form.Field name={`${text}.${language}`}>
      {(field) => <TextField field={field} id={`translation-${text}-${language}`} label={t(language)} lang={language} />}
    </form.Field>
  )
}
