import type { ComponentProps, JSX } from "react"

import { Section } from "react-email"

import { EmailBrandHeader } from "~/src/presentation/emails/email-brand-header"
import { EmailButton } from "~/src/presentation/emails/email-button"
import { EmailFallbackLink } from "~/src/presentation/emails/email-fallback-link"
import { EmailHeading } from "~/src/presentation/emails/email-heading"
import { EmailLayout } from "~/src/presentation/emails/email-layout"
import { EmailText } from "~/src/presentation/emails/email-text"

interface EmailActionLayoutProps extends ComponentProps<typeof EmailLayout> {
  readonly action: string
  readonly expiry: string
  readonly fallback: string
  readonly footer: string
  readonly heading: string
  readonly url: string
}

export const EmailActionLayout = ({
  action,
  children,
  expiry,
  fallback,
  footer,
  heading,
  url,
  ...props
}: EmailActionLayoutProps): JSX.Element => (
  <EmailLayout {...props}>
    <EmailBrandHeader />
    <Section>
      <EmailHeading>{heading}</EmailHeading>
      {children}
      <EmailButton href={url}>{action}</EmailButton>
      <EmailText variant="note">{expiry}</EmailText>
      <EmailFallbackLink url={url}>{fallback}</EmailFallbackLink>
      <EmailText variant="footer">{footer}</EmailText>
    </Section>
  </EmailLayout>
)
