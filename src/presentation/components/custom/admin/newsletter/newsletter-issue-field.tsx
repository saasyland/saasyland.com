import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { type StringField, fieldErrorMessage, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import {
  NEWSLETTER_ISSUE_TEXT,
  NEWSLETTER_ISSUE_VALIDATION_PARAMS,
  type NewsletterIssueText,
} from "~/src/modules/newsletter-issue/newsletter-issue.constants"

import { Field, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"
import { Textarea } from "~/src/presentation/components/shadcn/textarea"

import { ValidationFieldError } from "~/src/presentation/components/custom/validation-field-error"

interface NewsletterIssueFieldProps {
  readonly field: StringField
  readonly locale: SupportedLocale
  readonly text: NewsletterIssueText
}

export const NewsletterIssueField = ({ field, locale, text }: NewsletterIssueFieldProps): JSX.Element => {
  const t = useTranslations("pages.admin.newsletter.compose.form")

  const id = `newsletter-issue-${text}-${locale}`
  const control = {
    "aria-describedby": `${id}-error`,
    "aria-invalid": isFieldInvalid(field),
    id,
    lang: locale,
    name: field.name,
    onBlur: field.handleBlur,
    value: field.state.value ?? "",
  }

  return (
    <Field data-invalid={isFieldInvalid(field)}>
      <div className="flex items-center justify-between gap-3">
        <FieldLabel htmlFor={id}>{t(text)}</FieldLabel>
        <span className="font-mono text-spec text-muted-foreground">{locale}</span>
      </div>
      {text === NEWSLETTER_ISSUE_TEXT.SUBJECT && (
        <Input
          {...control}
          onChange={(event) => {
            field.handleChange(event.target.value)
          }}
        />
      )}
      {text === NEWSLETTER_ISSUE_TEXT.BODY && (
        <Textarea
          {...control}
          className="min-h-80"
          onChange={(event) => {
            field.handleChange(event.target.value)
          }}
        />
      )}
      {isFieldInvalid(field) && (
        <ValidationFieldError
          id={`${id}-error`}
          message={fieldErrorMessage(field.state.meta.errors)}
          namespace="newsletter-issue.validations"
          params={NEWSLETTER_ISSUE_VALIDATION_PARAMS}
        />
      )}
    </Field>
  )
}
