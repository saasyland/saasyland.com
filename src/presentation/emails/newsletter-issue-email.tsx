import type { JSX } from "react"

import { Hr, Link, Text } from "react-email"
import { useTranslations } from "use-intl"

import type { NewsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.types"

import { APP_DOMAIN } from "~/src/presentation/branding"
import { EmailHeading } from "~/src/presentation/emails/_components/email-heading"
import { EmailLayout } from "~/src/presentation/emails/_components/email-layout"

interface NewsletterIssueEmailProps extends Pick<NewsletterIssue["content"], "paragraphs" | "subject"> {
  readonly unsubscribeUrl: string
}

export const NewsletterIssueEmail = ({ paragraphs, subject, unsubscribeUrl }: NewsletterIssueEmailProps): JSX.Element => {
  const t = useTranslations("emails.newsletter-issue-email")

  const [opening] = paragraphs

  return (
    <EmailLayout preview={opening?.text ?? subject}>
      <EmailHeading className="mb-6">{subject}</EmailHeading>
      {paragraphs.map(({ offset, text }) => (
        <Text className="m-0 mb-4 text-base whitespace-pre-line text-neutral-700" key={offset}>
          {text}
        </Text>
      ))}
      <Hr className="my-8 border-neutral-200" />
      <Text className="m-0 text-sm text-neutral-500">
        {t("footer", { appDomain: APP_DOMAIN })}{" "}
        <Link className="text-neutral-500 underline" href={unsubscribeUrl}>
          {t("unsubscribe")}
        </Link>
      </Text>
    </EmailLayout>
  )
}
