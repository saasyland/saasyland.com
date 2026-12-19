import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { type StringField, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { RICH_TEXT_CODE_MARK } from "~/src/modules/_core/constants/text"
import type { LocalizedText } from "~/src/modules/_core/utils/localized-text"

import { courseFieldDescribedBy } from "~/src/lib/course-field"

import { Field, FieldDescription } from "~/src/presentation/components/shadcn/field"
import { Textarea } from "~/src/presentation/components/shadcn/textarea"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"
import { CourseFieldHeading } from "~/src/presentation/components/custom/admin/courses/course-field-heading"
import { CourseFieldSource } from "~/src/presentation/components/custom/admin/courses/course-field-source"
import { RichText } from "~/src/presentation/components/custom/rich-text"

const DESCRIPTION_HINT = { example: `${RICH_TEXT_CODE_MARK}bun run dev${RICH_TEXT_CODE_MARK}`, mark: RICH_TEXT_CODE_MARK }

interface LessonDescriptionFieldProps {
  readonly field: StringField
  readonly lang: SupportedLocale
  readonly source: LocalizedText
}

export const LessonDescriptionField = ({ field, lang, source }: LessonDescriptionFieldProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lessonEditor")
  const id = `lesson-description-${lang}`
  const text = field.state.value ?? ""

  return (
    <div className="flex flex-col gap-3">
      <Field data-invalid={isFieldInvalid(field)}>
        <CourseFieldHeading fieldId={id} label={t("description")} lang={lang} />
        <Textarea
          aria-describedby={`${id}-hint ${courseFieldDescribedBy(id)}`}
          aria-invalid={isFieldInvalid(field)}
          className="min-h-40 font-mono text-spec"
          id={id}
          lang={lang}
          name={field.name}
          onBlur={field.handleBlur}
          onChange={(event) => {
            field.handleChange(event.target.value)
          }}
          value={text}
        />
        <FieldDescription id={`${id}-hint`}>{t("descriptionHint", DESCRIPTION_HINT)}</FieldDescription>
        <CourseFieldSource fieldId={id} lang={lang} source={source} />
        <CourseFieldError field={field} fieldId={id} />
      </Field>
      {text.trim().length > 0 && (
        <section
          aria-label={t("descriptionPreview")}
          className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground"
        >
          <RichText lang={lang} text={text} />
        </section>
      )}
    </div>
  )
}
