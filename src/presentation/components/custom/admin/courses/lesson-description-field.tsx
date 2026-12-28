import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { Form } from "~/src/integrations/tanstack-form/form.types"

import { TEXT } from "~/src/modules/_core/constants/text"
import type { FormLanguagesState } from "~/src/modules/_core/types/form-languages-state"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"
import { LocalizedTextAreaField } from "~/src/presentation/components/custom/admin/localized-text-area-field"
import { RichText } from "~/src/presentation/components/custom/courses/rich-text"

const DESCRIPTION_HINT = { example: `${TEXT.CODE_MARK}bun run dev${TEXT.CODE_MARK}`, mark: TEXT.CODE_MARK }

interface LessonDescriptionFieldProps {
  readonly field: Form["stringField"]
  readonly languages: FormLanguagesState<"description">
}

export const LessonDescriptionField = ({ field, languages }: LessonDescriptionFieldProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lessonEditor")

  const { locale, texts } = languages
  const id = `lesson-description-${locale}`
  const text = field.state.value ?? ""

  return (
    <div className="flex flex-col gap-3">
      <LocalizedTextAreaField
        className="min-h-40 font-mono text-spec"
        field={field}
        hint={t("descriptionHint", DESCRIPTION_HINT)}
        id={id}
        label={t("description")}
        lang={locale}
        source={texts.description}
      >
        <CourseFieldError field={field} fieldId={id} />
      </LocalizedTextAreaField>
      {Boolean(text.trim()) && (
        <section
          aria-label={t("descriptionPreview")}
          className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground"
        >
          <RichText lang={locale} text={text} />
        </section>
      )}
    </div>
  )
}
