import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { type StringField, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"

import { RICH_TEXT_CODE_MARK } from "~/src/modules/_core/constants/text"

import type { FormLocale } from "~/src/hooks/use-form-locale"

import { localizedFieldDescribedBy } from "~/src/lib/localized-field"

import { Field, FieldDescription } from "~/src/presentation/components/shadcn/field"
import { Textarea } from "~/src/presentation/components/shadcn/textarea"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"
import { CourseFieldSource } from "~/src/presentation/components/custom/admin/courses/course-field-source"
import { LocalizedFieldHeading } from "~/src/presentation/components/custom/admin/localized-field-heading"
import { RichText } from "~/src/presentation/components/custom/rich-text"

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
      <Field data-invalid={isFieldInvalid(field)}>
        <LocalizedFieldHeading fieldId={id} lang={locale}>
          {t("description")}
        </LocalizedFieldHeading>
        <Textarea
          aria-describedby={`${id}-hint ${localizedFieldDescribedBy(id)}`}
          aria-invalid={isFieldInvalid(field)}
          className="min-h-40 font-mono text-spec"
          id={id}
          lang={locale}
          name={field.name}
          onBlur={field.handleBlur}
          onChange={(event) => {
            field.handleChange(event.target.value)
          }}
          value={text}
        />
        <FieldDescription id={`${id}-hint`}>{t("descriptionHint", DESCRIPTION_HINT)}</FieldDescription>
        <CourseFieldSource fieldId={id} lang={locale} source={texts.description} />
        <CourseFieldError field={field} fieldId={id} />
      </Field>
      {text.trim().length > 0 && (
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
