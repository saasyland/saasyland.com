import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { fieldErrorMessage, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import type { Form } from "~/src/integrations/tanstack-form/form.types"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { NEWSLETTER_ISSUE } from "~/src/modules/newsletter-issue/newsletter-issue.constants"
import type { NewsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.types"

import { Field, FieldLabel } from "~/src/presentation/components/shadcn/field"

import { NewsletterIssueControl } from "~/src/presentation/components/custom/admin/newsletter/newsletter-issue-control"
import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

interface NewsletterIssueFieldProps {
  readonly field: Form["stringField"]
  readonly locale: I18n["locale"]
  readonly text: NewsletterIssue["text"]
}

export const NewsletterIssueField = ({ field, locale, text }: NewsletterIssueFieldProps): JSX.Element => {
  const t = useTranslations("pages.admin.newsletter.compose.form")

  const id = `newsletter-issue-${text}-${locale}`

  return (
    <Field data-invalid={isFieldInvalid(field)}>
      <div className="flex items-center justify-between gap-3">
        <FieldLabel htmlFor={id}>{t(text)}</FieldLabel>
        <span className="font-mono text-spec text-muted-foreground">{locale}</span>
      </div>
      <NewsletterIssueControl field={field} id={id} locale={locale} text={text} />
      {isFieldInvalid(field) && (
        <ValidationFieldError
          id={`${id}-error`}
          message={fieldErrorMessage(field.state.meta.errors)}
          namespace={NAMESPACES.NEWSLETTER_ISSUE.VALIDATIONS}
          values={NEWSLETTER_ISSUE.LIMITS}
        />
      )}
    </Field>
  )
}
