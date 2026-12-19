import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { useCourseForm } from "~/src/hooks/use-course-form"

import { CourseTextAreaField } from "~/src/presentation/components/custom/admin/courses/course-text-area-field"
import { CourseTextField } from "~/src/presentation/components/custom/admin/courses/course-text-field"
import { CourseTranslationField } from "~/src/presentation/components/custom/admin/courses/course-translation-field"
import { FormLanguages } from "~/src/presentation/components/custom/admin/form-languages"
import { TranslationsSheet } from "~/src/presentation/components/custom/admin/translations-sheet"

type CourseFormTextsProps = Readonly<Pick<ReturnType<typeof useCourseForm>, "form" | "languages">>

export const CourseFormTexts = ({ form, languages }: CourseFormTextsProps): JSX.Element => {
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
          <CourseTextField field={field} id={`course-title-${locale}`} label={t("courseTitle")} lang={locale} source={texts.title} />
        )}
      </form.Field>
      <form.Field key={`summary-${locale}`} name={`summary.${locale}`}>
        {(field) => (
          <CourseTextAreaField field={field} id={`course-summary-${locale}`} label={t("summary")} lang={locale} source={texts.summary} />
        )}
      </form.Field>
    </>
  )
}
