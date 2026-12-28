import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { COURSE } from "~/src/modules/course/course.constants"

import type { useLessonForm } from "~/src/hooks/courses/use-lesson-form"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"
import { CourseTranslationField } from "~/src/presentation/components/custom/admin/courses/course-translation-field"
import { LessonDescriptionField } from "~/src/presentation/components/custom/admin/courses/lesson-description-field"
import { FormLanguages } from "~/src/presentation/components/custom/admin/form-languages"
import { LocalizedTextAreaField } from "~/src/presentation/components/custom/admin/localized-text-area-field"
import { LocalizedTextField } from "~/src/presentation/components/custom/admin/localized-text-field"
import { TranslationsSheet } from "~/src/presentation/components/custom/admin/translations-sheet"

export const LessonFormTexts = ({
  form,
  languages,
}: Readonly<Pick<ReturnType<typeof useLessonForm>, "form" | "languages">>): JSX.Element => {
  const t = useTranslations("pages.admin.courses")

  const { locale, texts } = languages

  return (
    <>
      <FormLanguages languages={languages}>
        <TranslationsSheet
          fields={[
            { id: COURSE.TEXT.TITLE, label: t("lesson.title") },
            { id: COURSE.TEXT.SUMMARY, label: t("lesson.summary") },
            { id: COURSE.TEXT.DESCRIPTION, label: t("lessonEditor.description") },
          ]}
          languages={languages}
        >
          {({ language, text }) => <CourseTranslationField form={form} language={language} text={text} />}
        </TranslationsSheet>
      </FormLanguages>
      <form.Field key={`title-${locale}`} name={`title.${locale}`}>
        {(field) => (
          <LocalizedTextField field={field} id={`lesson-title-${locale}`} label={t("lesson.title")} lang={locale} source={texts.title}>
            <CourseFieldError field={field} fieldId={`lesson-title-${locale}`} />
          </LocalizedTextField>
        )}
      </form.Field>
      <form.Field key={`summary-${locale}`} name={`summary.${locale}`}>
        {(field) => (
          <LocalizedTextAreaField
            field={field}
            id={`lesson-summary-${locale}`}
            label={t("lesson.summary")}
            lang={locale}
            source={texts.summary}
          >
            <CourseFieldError field={field} fieldId={`lesson-summary-${locale}`} />
          </LocalizedTextAreaField>
        )}
      </form.Field>
      <form.Field key={`description-${locale}`} name={`description.${locale}`}>
        {(field) => <LessonDescriptionField field={field} languages={languages} />}
      </form.Field>
    </>
  )
}
