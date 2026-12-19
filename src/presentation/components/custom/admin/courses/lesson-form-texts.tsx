import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import type { useLessonForm } from "~/src/hooks/use-lesson-form"

import { CourseFormLanguages } from "~/src/presentation/components/custom/admin/courses/course-form-languages"
import { CourseTextAreaField } from "~/src/presentation/components/custom/admin/courses/course-text-area-field"
import { CourseTextField } from "~/src/presentation/components/custom/admin/courses/course-text-field"
import { LessonDescriptionField } from "~/src/presentation/components/custom/admin/courses/lesson-description-field"

type LessonFormTextsProps = Readonly<Pick<ReturnType<typeof useLessonForm>, "form" | "languages">>

export const LessonFormTexts = ({ form, languages }: LessonFormTextsProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses")

  const { locale, texts } = languages

  return (
    <>
      <CourseFormLanguages
        fields={[
          { id: "title", label: t("lesson.title") },
          { id: "summary", label: t("lesson.summary") },
          { id: "description", label: t("lessonEditor.description") },
        ]}
        form={form}
        languages={languages}
      />
      <form.Field key={`title-${locale}`} name={`title.${locale}`}>
        {(field) => (
          <CourseTextField
            field={field}
            id={`lesson-title-${locale}`}
            label={t("lesson.title")}
            lang={locale}
            source={texts.title[I18N.DEFAULT_LOCALE]}
          />
        )}
      </form.Field>
      <form.Field key={`summary-${locale}`} name={`summary.${locale}`}>
        {(field) => (
          <CourseTextAreaField
            field={field}
            id={`lesson-summary-${locale}`}
            label={t("lesson.summary")}
            lang={locale}
            source={texts.summary[I18N.DEFAULT_LOCALE]}
          />
        )}
      </form.Field>
      <form.Field key={`description-${locale}`} name={`description.${locale}`}>
        {(field) => <LessonDescriptionField field={field} lang={locale} source={texts.description[I18N.DEFAULT_LOCALE]} />}
      </form.Field>
    </>
  )
}
