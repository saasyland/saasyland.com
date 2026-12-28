import type { JSX } from "react"

import { useTranslations } from "use-intl"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import type { Account } from "~/src/modules/account/account.types"
import type { User } from "~/src/modules/user/user.types"

import { useFormat } from "~/src/hooks/intl/use-format"

import { APP_NAME } from "~/src/presentation/branding"
import { EmailBrandHeader } from "~/src/presentation/emails/_components/email-brand-header"
import { EmailButton } from "~/src/presentation/emails/_components/email-button"
import { EmailFallbackLink } from "~/src/presentation/emails/_components/email-fallback-link"
import { EmailHeading } from "~/src/presentation/emails/_components/email-heading"
import { EmailLayout } from "~/src/presentation/emails/_components/email-layout"
import { emailLinkTag } from "~/src/presentation/emails/_components/email-link-tags"
import { EmailText } from "~/src/presentation/emails/_components/email-text"

interface ExistingAccountEmailProps {
  readonly name: User["select"]["name"]
  readonly providers: readonly Account["select"]["providerId"][]
  readonly resetPasswordUrl: string
  readonly signInUrl: string
}

export const ExistingAccountEmail = ({ name, providers, resetPasswordUrl, signInUrl }: ExistingAccountEmailProps): JSX.Element => {
  const t = useTranslations("emails.existing-account-email")
  const format = useFormat()

  const linked = new Set(providers)
  const methods = [
    ...(linked.has(AUTH.PROVIDER.CREDENTIAL) ? [t("credentialMethod")] : []),
    ...AUTH.OAUTH.PROVIDERS.filter(({ id }) => linked.has(id)).map((provider) => provider.name),
  ]
  const [method] = methods

  return (
    <EmailLayout preview={t("preview", { appName: APP_NAME })}>
      <EmailBrandHeader />
      <EmailHeading>{t("heading", { appName: APP_NAME })}</EmailHeading>
      <EmailText variant="lead">{t("body", { appName: APP_NAME, name })}</EmailText>
      {method && <EmailText variant="lead">{t("methods", { methods: format.list(methods, I18N.FORMATS.list.disjunction) })}</EmailText>}
      <EmailButton href={signInUrl}>{t("button")}</EmailButton>
      <EmailFallbackLink url={signInUrl}>{t("fallback")}</EmailFallbackLink>
      <EmailText variant="note">{t.rich("resetPassword", { link: emailLinkTag(resetPasswordUrl) })}</EmailText>
      <EmailText variant="footer">{t("footer")}</EmailText>
    </EmailLayout>
  )
}
