import type { JSX } from "react"

import { Section } from "react-email"
import { createFormatter, createTranslator } from "use-intl"

import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { OAUTH_PROVIDERS } from "~/src/data/auth"

import type emailMessages from "~/messages/en-US/emails.existing-account-email.json"
import { APP_NAME } from "~/src/presentation/branding"
import { EmailBrandHeader } from "~/src/presentation/emails/_components/email-brand-header"
import { EmailButton } from "~/src/presentation/emails/_components/email-button"
import { EmailFallbackLink } from "~/src/presentation/emails/_components/email-fallback-link"
import { EmailHeading } from "~/src/presentation/emails/_components/email-heading"
import { EmailLayout } from "~/src/presentation/emails/_components/email-layout"
import { emailLinkTag } from "~/src/presentation/emails/_components/email-link-tags"
import { EmailText } from "~/src/presentation/emails/_components/email-text"

export const EXISTING_ACCOUNT_EMAIL_NAMESPACE = "emails.existing-account-email"

interface ExistingAccountEmailProps {
  readonly locale: SupportedLocale
  readonly messages: typeof emailMessages
  readonly name: string
  readonly providers: readonly string[]
  readonly resetPasswordUrl: string
  readonly signInUrl: string
}

export const ExistingAccountEmail = ({
  locale,
  messages,
  name,
  providers,
  resetPasswordUrl,
  signInUrl,
}: Readonly<ExistingAccountEmailProps>): JSX.Element => {
  const format = createFormatter({ locale })
  const t = createTranslator({
    locale,
    messages: { emails: { "existing-account-email": messages } },
    namespace: EXISTING_ACCOUNT_EMAIL_NAMESPACE,
  })

  const linked = new Set(providers)
  const methods = [
    ...(linked.has(AUTH_PROVIDER.CREDENTIAL) ? [t("credentialMethod")] : []),
    ...OAUTH_PROVIDERS.filter(({ id }) => linked.has(id)).map(({ name: provider }) => provider),
  ]

  return (
    <EmailLayout lang={locale} preview={t("preview", { appName: APP_NAME })}>
      <EmailBrandHeader />
      <Section>
        <EmailHeading>{t("heading", { appName: APP_NAME })}</EmailHeading>
        <EmailText variant="lead">{t("body", { appName: APP_NAME, name })}</EmailText>
        {methods.length > 0 && (
          <EmailText variant="lead">{t("methods", { methods: format.list(methods, { type: "disjunction" }) })}</EmailText>
        )}
        <EmailButton href={signInUrl}>{t("button")}</EmailButton>
        <EmailFallbackLink url={signInUrl}>{t("fallback")}</EmailFallbackLink>
        <EmailText variant="note">{t.rich("resetPassword", { link: emailLinkTag(resetPasswordUrl) })}</EmailText>
        <EmailText variant="footer">{t("footer")}</EmailText>
      </Section>
    </EmailLayout>
  )
}
