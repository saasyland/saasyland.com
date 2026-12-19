import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { useLessonForm } from "~/src/hooks/use-lesson-form"

import { CourseTextAreaField } from "~/src/presentation/components/custom/admin/courses/course-text-area-field"
import { CourseTextField } from "~/src/presentation/components/custom/admin/courses/course-text-field"
import { CourseTranslationField } from "~/src/presentation/components/custom/admin/courses/course-translation-field"
import { LessonDescriptionField } from "~/src/presentation/components/custom/admin/courses/lesson-description-field"
import { FormLanguages } from "~/src/presentation/components/custom/admin/form-languages"
import { TranslationsSheet } from "~/src/presentation/components/custom/admin/translations-sheet"

type LessonFormTextsProps = Readonly<Pick<ReturnType<typeof useLessonForm>, "form" | "languages">>

export const LessonFormTexts = ({ form, languages }: LessonFormTextsProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses")

  const { locale, texts } = languages

  return (
    <>
      <FormLanguages languages={languages}>
        <TranslationsSheet
          fields={[
            { id: "title", label: t("lesson.title") },
            { id: "summary", label: t("lesson.summary") },
            { id: "description", label: t("lessonEditor.description") },
          ]}
          languages={languages}
        >
          {({ language, text }) => <CourseTranslationField form={form} language={language} text={text} />}
        </TranslationsSheet>
      </FormLanguages>
      <form.Field key={`title-${locale}`} name={`title.${locale}`}>
        {(field) => (
          <CourseTextField field={field} id={`lesson-title-${locale}`} label={t("lesson.title")} lang={locale} source={texts.title} />
        )}
      </form.Field>
      <form.Field key={`summary-${locale}`} name={`summary.${locale}`}>
        {(field) => (
          <CourseTextAreaField
            field={field}
            id={`lesson-summary-${locale}`}
            label={t("lesson.summary")}
            lang={locale}
            source={texts.summary}
          />
        )}
      </form.Field>
      <form.Field key={`description-${locale}`} name={`description.${locale}`}>
        {(field) => <LessonDescriptionField field={field} languages={languages} />}
      </form.Field>
    </>
  )
}
