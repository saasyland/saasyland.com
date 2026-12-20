import type { FunctionComponent, JSX, ReactNode } from "react"

import { useTranslations } from "use-intl/react"

import type { StringField } from "~/src/integrations/tanstack-form/form.fields"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"
import { LocalizedTextAreaField } from "~/src/presentation/components/custom/admin/localized-text-area-field"
import { LocalizedTextField } from "~/src/presentation/components/custom/admin/localized-text-field"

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
  const TextField = text === "title" ? LocalizedTextField : LocalizedTextAreaField
  const id = `translation-${text}-${language}`

  return (
    <form.Field name={`${text}.${language}`}>
      {(field) => (
        <TextField field={field} id={id} label={t(language)} lang={language}>
          <CourseFieldError field={field} fieldId={id} />
        </TextField>
      )}
    </form.Field>
  )
}
