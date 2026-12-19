import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import type { useCourseForm } from "~/src/hooks/use-course-form"

import { CourseFormLanguages } from "~/src/presentation/components/custom/admin/courses/course-form-languages"
import { CourseTextAreaField } from "~/src/presentation/components/custom/admin/courses/course-text-area-field"
import { CourseTextField } from "~/src/presentation/components/custom/admin/courses/course-text-field"

type CourseFormTextsProps = Readonly<Pick<ReturnType<typeof useCourseForm>, "form" | "languages">>

export const CourseFormTexts = ({ form, languages }: CourseFormTextsProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.form")

  const { locale, texts } = languages

  return (
    <>
      <CourseFormLanguages
        fields={[
          { id: "title", label: t("courseTitle") },
          { id: "summary", label: t("summary") },
        ]}
        form={form}
        languages={languages}
      />
      <form.Field key={`title-${locale}`} name={`title.${locale}`}>
        {(field) => (
          <CourseTextField
            field={field}
            id={`course-title-${locale}`}
            label={t("courseTitle")}
            lang={locale}
            source={texts.title[I18N.DEFAULT_LOCALE]}
          />
        )}
      </form.Field>
      <form.Field key={`summary-${locale}`} name={`summary.${locale}`}>
        {(field) => (
          <CourseTextAreaField
            field={field}
            id={`course-summary-${locale}`}
            label={t("summary")}
            lang={locale}
            source={texts.summary[I18N.DEFAULT_LOCALE]}
          />
        )}
      </form.Field>
    </>
  )
}
