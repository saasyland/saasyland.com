import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { useCourseForm } from "~/src/hooks/use-course-form"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"
import { CourseTranslationField } from "~/src/presentation/components/custom/admin/courses/course-translation-field"
import { FormLanguages } from "~/src/presentation/components/custom/admin/form-languages"
import { LocalizedTextAreaField } from "~/src/presentation/components/custom/admin/localized-text-area-field"
import { LocalizedTextField } from "~/src/presentation/components/custom/admin/localized-text-field"
import { TranslationsSheet } from "~/src/presentation/components/custom/admin/translations-sheet"

export const CourseFormTexts = ({
  form,
  languages,
}: Readonly<Pick<ReturnType<typeof useCourseForm>, "form" | "languages">>): JSX.Element => {
  const t = useTranslations("pages.admin.courses.form")

  const { locale, texts } = languages

  return (
    <>
      <FormLanguages languages={languages}>
        <TranslationsSheet
          fields={[
            { id: "title", label: t("courseTitle") },
            { id: "summary", label: t("summary") },
          ]}
          languages={languages}
        >
          {({ language, text }) => <CourseTranslationField form={form} language={language} text={text} />}
        </TranslationsSheet>
      </FormLanguages>
      <form.Field key={`title-${locale}`} name={`title.${locale}`}>
        {(field) => (
          <LocalizedTextField field={field} id={`course-title-${locale}`} label={t("courseTitle")} lang={locale} source={texts.title}>
            <CourseFieldError field={field} fieldId={`course-title-${locale}`} />
          </LocalizedTextField>
        )}
      </form.Field>
      <form.Field key={`summary-${locale}`} name={`summary.${locale}`}>
        {(field) => (
          <LocalizedTextAreaField field={field} id={`course-summary-${locale}`} label={t("summary")} lang={locale} source={texts.summary}>
            <CourseFieldError field={field} fieldId={`course-summary-${locale}`} />
          </LocalizedTextAreaField>
        )}
      </form.Field>
    </>
  )
}
