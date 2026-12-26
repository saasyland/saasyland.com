import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { StringField } from "~/src/integrations/tanstack-form/form.fields"

import { RICH_TEXT_CODE_MARK } from "~/src/modules/_core/constants/text"

import type { FormLocale } from "~/src/hooks/use-form-locale"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"
import { LocalizedTextAreaField } from "~/src/presentation/components/custom/admin/localized-text-area-field"
import { RichText } from "~/src/presentation/components/custom/courses/rich-text"

const DESCRIPTION_HINT = { example: `${RICH_TEXT_CODE_MARK}bun run dev${RICH_TEXT_CODE_MARK}`, mark: RICH_TEXT_CODE_MARK }

interface LessonDescriptionFieldProps {
  readonly field: StringField
  readonly languages: FormLocale<"description">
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
      {text.trim() !== "" && (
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
