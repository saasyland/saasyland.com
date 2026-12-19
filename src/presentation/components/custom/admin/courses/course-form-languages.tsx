import type { FunctionComponent, JSX, ReactNode } from "react"

import type { StringField } from "~/src/integrations/tanstack-form/form.fields"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type { FormLocale } from "~/src/hooks/use-form-locale"

import { CourseTextAreaField } from "~/src/presentation/components/custom/admin/courses/course-text-area-field"
import { CourseTextField } from "~/src/presentation/components/custom/admin/courses/course-text-field"
import { FormLanguages } from "~/src/presentation/components/custom/admin/form-languages"
import { TranslationsSheet } from "~/src/presentation/components/custom/admin/translations-sheet"

interface LocalizedTextForm<TText extends string> {
  readonly Field: FunctionComponent<{
    readonly children: (field: StringField) => ReactNode
    readonly name: `${TText}.${SupportedLocale}`
  }>
}

interface CourseFormLanguagesProps<TText extends string> {
  readonly fields: readonly { readonly id: TText; readonly label: string }[]
  readonly form: LocalizedTextForm<TText>
  readonly languages: FormLocale<TText>
}

export const CourseFormLanguages = <TText extends string>({ fields, form, languages }: CourseFormLanguagesProps<TText>): JSX.Element => (
  <FormLanguages languages={languages}>
    <TranslationsSheet fields={fields} languages={languages}>
      {({ label, language, text }) => (
        <form.Field name={`${text}.${language}`}>
          {(field) => {
            const TextField = text === "title" ? CourseTextField : CourseTextAreaField

            return <TextField field={field} id={`translation-${text}-${language}`} label={label} lang={language} />
          }}
        </form.Field>
      )}
    </TranslationsSheet>
  </FormLanguages>
)
