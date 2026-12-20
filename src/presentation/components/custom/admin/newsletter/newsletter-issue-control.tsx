import type { ChangeEvent, ComponentProps, JSX } from "react"

import { type StringField, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { NEWSLETTER_ISSUE_TEXT, type NewsletterIssueText } from "~/src/modules/newsletter-issue/newsletter-issue.constants"

import { Input } from "~/src/presentation/components/shadcn/input"
import { Textarea } from "~/src/presentation/components/shadcn/textarea"

interface NewsletterIssueControlProps extends Required<Pick<ComponentProps<"input">, "id">> {
  readonly field: StringField
  readonly locale: SupportedLocale
  readonly text: NewsletterIssueText
}

export const NewsletterIssueControl = ({ field, id, locale, text }: NewsletterIssueControlProps): JSX.Element => {
  const control = {
    "aria-describedby": `${id}-error`,
    "aria-invalid": isFieldInvalid(field),
    id,
    lang: locale,
    name: field.name,
    onBlur: field.handleBlur,

    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      field.handleChange(event.target.value)
    },

    value: field.state.value ?? "",
  }

  if (text === NEWSLETTER_ISSUE_TEXT.SUBJECT) {
    return <Input {...control} />
  }

  return <Textarea {...control} className="min-h-80" />
}
