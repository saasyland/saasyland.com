import type { ChangeEvent, ComponentProps, JSX } from "react"

import { isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import type { Form } from "~/src/integrations/tanstack-form/form.types"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { NEWSLETTER_ISSUE } from "~/src/modules/newsletter-issue/newsletter-issue.constants"
import type { NewsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.types"

import { Input } from "~/src/presentation/components/shadcn/input"
import { Textarea } from "~/src/presentation/components/shadcn/textarea"

interface NewsletterIssueControlProps extends Required<Pick<ComponentProps<"input">, "id">> {
  readonly field: Form["stringField"]
  readonly locale: I18n["locale"]
  readonly text: NewsletterIssue["text"]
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

  if (text === NEWSLETTER_ISSUE.TEXT.SUBJECT) {
    return <Input {...control} />
  }

  return <Textarea {...control} className="min-h-80" />
}
