import type { ComponentProps, JSX } from "react"

import { COURSE } from "~/src/modules/course/course.constants"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"
import { CourseTranslationField } from "~/src/presentation/components/custom/admin/courses/course-translation-field"
import { FormLanguages } from "~/src/presentation/components/custom/admin/form-languages"
import { LocalizedTextAreaField } from "~/src/presentation/components/custom/admin/localized-text-area-field"
import { LocalizedTextField } from "~/src/presentation/components/custom/admin/localized-text-field"
import { TranslationsSheet } from "~/src/presentation/components/custom/admin/translations-sheet"

interface CourseTextFieldsProps<TText extends string>
  extends
    Pick<ComponentProps<typeof CourseTranslationField<TText>>, "form">,
    Pick<ComponentProps<typeof TranslationsSheet<TText>>, "fields" | "languages"> {
  readonly idPrefix: string
}

export const CourseTextFields = <TText extends string>({
  fields,
  form,
  idPrefix,
  languages,
}: CourseTextFieldsProps<TText>): JSX.Element => {
  const { locale, texts } = languages

  return (
    <>
      <FormLanguages languages={languages}>
        <TranslationsSheet fields={fields} languages={languages}>
          {({ language, text }) => <CourseTranslationField form={form} language={language} text={text} />}
        </TranslationsSheet>
      </FormLanguages>
      {fields.map((text) => {
        const TextField = text.id === COURSE.TEXT.TITLE ? LocalizedTextField : LocalizedTextAreaField
        const id = `${idPrefix}-${text.id}-${locale}`

        return (
          <form.Field key={id} name={`${text.id}.${locale}`}>
            {(field) => (
              <TextField field={field} id={id} label={text.label} lang={locale} source={texts[text.id]}>
                <CourseFieldError field={field} fieldId={id} />
              </TextField>
            )}
          </form.Field>
        )
      })}
    </>
  )
}
