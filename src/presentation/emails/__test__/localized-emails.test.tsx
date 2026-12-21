import { render } from "react-email"
import { createTranslator } from "use-intl"
import { expect, it } from "vite-plus/test"

import { AUTH_PROVIDER, EMAIL_LINK_LIFETIME_HOURS } from "~/src/integrations/better-auth/auth.constants"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { loadNamespace } from "~/src/integrations/use-intl/i18n.messages"

import { LICENSE_STATUS, LICENSE_UPGRADE_NOTICE, REVOKED_LICENSE_STATUSES } from "~/src/modules/license/license.constants"
import { WITHDRAWAL_CHANNELS, WITHDRAWAL_ELIGIBILITIES } from "~/src/modules/withdrawal/withdrawal.constants"

import { CLI_SETUP_LINES } from "~/src/data/cli"

import type changeEmailMessages from "~/messages/en-US/emails.change-email-confirmation-email.json"
import type existingAccountMessages from "~/messages/en-US/emails.existing-account-email.json"
import type licenseRevocationMessages from "~/messages/en-US/emails.license-revocation-email.json"
import type newsletterNotificationMessages from "~/messages/en-US/emails.newsletter-notification-email.json"
import type passwordChangedMessages from "~/messages/en-US/emails.password-changed-email.json"
import type purchaseConfirmationMessages from "~/messages/en-US/emails.purchase-confirmation-email.json"
import type repeatedSignUpMessages from "~/messages/en-US/emails.repeated-sign-up-email.json"
import type resetPasswordMessages from "~/messages/en-US/emails.reset-password-email.json"
import type unmatchedOrderAlertMessages from "~/messages/en-US/emails.unmatched-order-alert-email.json"
import type verifyEmailMessages from "~/messages/en-US/emails.verify-email.json"
import type withdrawalAcknowledgementMessages from "~/messages/en-US/emails.withdrawal-acknowledgement-email.json"
import type withdrawalNotificationMessages from "~/messages/en-US/emails.withdrawal-notification-email.json"
import { APP_NAME, CONTACT_EMAIL } from "~/src/presentation/branding"
import { ChangeEmailConfirmationEmail } from "~/src/presentation/emails/change-email-confirmation-email"
import { EXISTING_ACCOUNT_EMAIL_NAMESPACE, ExistingAccountEmail } from "~/src/presentation/emails/existing-account-email"
import { LICENSE_REVOCATION_EMAIL_NAMESPACE, LicenseRevocationEmail } from "~/src/presentation/emails/license-revocation-email"
import { NEWSLETTER_NOTIFICATION_NAMESPACE, NewsletterNotificationEmail } from "~/src/presentation/emails/newsletter-notification-email"
import { PASSWORD_CHANGED_EMAIL_NAMESPACE, PasswordChangedEmail } from "~/src/presentation/emails/password-changed-email"
import { PURCHASE_CONFIRMATION_EMAIL_NAMESPACE, PurchaseConfirmationEmail } from "~/src/presentation/emails/purchase-confirmation-email"
import { REPEATED_SIGN_UP_EMAIL_NAMESPACE, RepeatedSignUpEmail } from "~/src/presentation/emails/repeated-sign-up-email"
import { ResetPasswordEmail } from "~/src/presentation/emails/reset-password-email"
import { UNMATCHED_ORDER_ALERT_EMAIL_NAMESPACE, UnmatchedOrderAlertEmail } from "~/src/presentation/emails/unmatched-order-alert-email"
import { VerifyEmail } from "~/src/presentation/emails/verify-email"
import {
  WITHDRAWAL_ACKNOWLEDGEMENT_EMAIL_NAMESPACE,
  WithdrawalAcknowledgementEmail,
} from "~/src/presentation/emails/withdrawal-acknowledgement-email"
import {
  WITHDRAWAL_NOTIFICATION_EMAIL_NAMESPACE,
  WithdrawalNotificationEmail,
} from "~/src/presentation/emails/withdrawal-notification-email"

it.each(I18N.SUPPORTED_LOCALES)("renders account emails in %s with working action links", async (locale) => {
  const url = `https://example.com/${locale}/auth/verify-email?token=example`
  const reset = await loadNamespace<typeof resetPasswordMessages>({ locale, namespace: "emails.reset-password-email" })
  const verify = await loadNamespace<typeof verifyEmailMessages>({ locale, namespace: "emails.verify-email" })
  const change = await loadNamespace<typeof changeEmailMessages>({ locale, namespace: "emails.change-email-confirmation-email" })
  const templates = [
    <ResetPasswordEmail key="reset" locale={locale} messages={reset} name="Alex" resetPasswordUrl={url} />,
    <VerifyEmail key="verify" locale={locale} messages={verify} name="Alex" verifyUrl={url} />,
    <ChangeEmailConfirmationEmail
      key="change"
      locale={locale}
      messages={change}
      name="Alex"
      newEmail="alex@example.test"
      confirmUrl={url}
    />,
  ]
  for (const template of templates) {
    const html = await render(template)

    expect(html).toContain(`lang="${locale}"`)
    expect(html).toContain(`href="${url}"`)
    expect(html).toContain("Alex")
    expect(html).not.toContain("{name}")
    expect(html).not.toContain("{newEmail}")
  }
})

it.each(I18N.SUPPORTED_LOCALES)("renders the existing account notice in %s with its sign-in and password reset links", async (locale) => {
  const signInUrl = `https://example.com/${locale}/auth/sign-in`
  const resetPasswordUrl = `https://example.com/${locale}/auth/forgot-password`
  const messages = await loadNamespace<typeof existingAccountMessages>({ locale, namespace: EXISTING_ACCOUNT_EMAIL_NAMESPACE })

  const html = await render(
    <ExistingAccountEmail
      locale={locale}
      messages={messages}
      name="Alex"
      providers={[AUTH_PROVIDER.CREDENTIAL, AUTH_PROVIDER.GITHUB]}
      resetPasswordUrl={resetPasswordUrl}
      signInUrl={signInUrl}
    />,
  )

  expect(html).toContain(`lang="${locale}"`)
  expect(html).toContain(`href="${signInUrl}"`)
  expect(html).toContain(`href="${resetPasswordUrl}"`)
  expect(html).toContain("Alex")
  expect(html).toContain(APP_NAME)
  expect(html).toContain("GitHub")
  expect(html).not.toMatch(/\{\w+\}|<\/?link>/u)
})

it.each(I18N.SUPPORTED_LOCALES)("renders the repeated sign-up notice in %s with its verification link and no name", async (locale) => {
  const verifyUrl = `https://example.com/${locale}/auth/verify-email?token=example`
  const messages = await loadNamespace<typeof repeatedSignUpMessages>({ locale, namespace: REPEATED_SIGN_UP_EMAIL_NAMESPACE })

  const html = await render(<RepeatedSignUpEmail locale={locale} messages={messages} verifyUrl={verifyUrl} />)

  expect(html).toContain(`lang="${locale}"`)
  expect(html).toContain(`href="${verifyUrl}"`)
  expect(html).toContain(APP_NAME)
  expect(html).toContain(String(EMAIL_LINK_LIFETIME_HOURS))
  expect(html).not.toMatch(/\{\w+\}/u)
})

it.each(I18N.SUPPORTED_LOCALES)("renders the password change notice in %s with its sign-in, reset and contact links", async (locale) => {
  const signInUrl = `https://example.com/${locale}/auth/sign-in`
  const resetPasswordUrl = `https://example.com/${locale}/auth/forgot-password`
  const messages = await loadNamespace<typeof passwordChangedMessages>({ locale, namespace: PASSWORD_CHANGED_EMAIL_NAMESPACE })

  const html = await render(
    <PasswordChangedEmail locale={locale} messages={messages} name="Alex" resetPasswordUrl={resetPasswordUrl} signInUrl={signInUrl} />,
  )

  expect(html).toContain(`lang="${locale}"`)

  for (const href of [signInUrl, resetPasswordUrl, `mailto:${CONTACT_EMAIL}`]) {
    expect(html).toContain(`href="${href}"`)
  }

  expect(html).toContain("Alex")
  expect(html).not.toMatch(/\{\w+\}|<\/?(?:reset|mail)>/u)
})

it.each(I18N.SUPPORTED_LOCALES)("states in %s how long the verification, reset and email change links work", async (locale) => {
  const url = `https://example.com/${locale}/auth/verify-email?token=example`
  const reset = await loadNamespace<typeof resetPasswordMessages>({ locale, namespace: "emails.reset-password-email" })
  const verify = await loadNamespace<typeof verifyEmailMessages>({ locale, namespace: "emails.verify-email" })
  const change = await loadNamespace<typeof changeEmailMessages>({ locale, namespace: "emails.change-email-confirmation-email" })
  const expiry = (message: string): string =>
    createTranslator({ locale, messages: { message } })("message", { hours: EMAIL_LINK_LIFETIME_HOURS })
  const rendered = [
    { html: await render(<ResetPasswordEmail locale={locale} messages={reset} name="Alex" resetPasswordUrl={url} />), messages: reset },
    { html: await render(<VerifyEmail locale={locale} messages={verify} name="Alex" verifyUrl={url} />), messages: verify },
    {
      html: await render(
        <ChangeEmailConfirmationEmail locale={locale} messages={change} name="Alex" newEmail="alex@example.test" confirmUrl={url} />,
      ),
      messages: change,
    },
  ]

  for (const { html, messages } of rendered) {
    expect(html).toContain(expiry(messages.expiry))
    expect(html).toContain(messages.fallback)
    expect(html.split(`href="${url}"`)).toHaveLength(3)
    expect(html).toContain(APP_NAME)
  }
})

const PURCHASE_LINKS = {
  account: "https://example.com/app/license",
  docs: "https://example.com/docs/cli",
  licence: "https://example.com/licence",
  refunds: "https://example.com/refunds",
  terms: "https://example.com/terms",
  withdrawal: "https://example.com/withdrawal",
}

const PURCHASE_STEP = { link: "Open the courses", text: "Your licence includes the courses.", url: "https://example.com/courses" }

it.each(I18N.SUPPORTED_LOCALES.flatMap((locale) => [true, false].map((withdrawalConsent) => ({ locale, withdrawalConsent }))))(
  "renders the purchase confirmation in $locale with consent $withdrawalConsent, every value filled in and every link",
  async ({ locale, withdrawalConsent }) => {
    const messages = await loadNamespace<typeof purchaseConfirmationMessages>({ locale, namespace: PURCHASE_CONFIRMATION_EMAIL_NAMESPACE })

    const html = await render(
      <PurchaseConfirmationEmail
        amount={279.3}
        currency="EUR"
        links={PURCHASE_LINKS}
        locale={locale}
        messages={messages}
        orderedAt={new Date("2026-11-16T09:30:00.000Z")}
        reference="SAASYLAND-0042"
        refundDeadline={new Date("2026-11-30T09:30:00.000Z")}
        steps={[PURCHASE_STEP]}
        tierName="Agency"
        withdrawalConsent={withdrawalConsent}
      />,
    )

    expect(html).toContain(`lang="${locale}"`)
    expect(html).toContain("SAASYLAND-0042")
    expect(html).toContain(`href="${PURCHASE_STEP.url}"`)

    for (const { command } of CLI_SETUP_LINES) {
      expect(html).toContain(command)
    }

    expect(html).toContain("Agency")
    expect(html).not.toMatch(/\{\w+\}/u)

    for (const href of Object.values(PURCHASE_LINKS)) {
      expect(html).toContain(`href="${href}"`)
    }
  },
)

const REVOCATION_LINKS = {
  account: "https://example.com/app/license",
  licence: "https://example.com/licence",
  refunds: "https://example.com/refunds",
}

it.each(I18N.SUPPORTED_LOCALES.flatMap((locale) => REVOKED_LICENSE_STATUSES.map((status) => ({ locale, status }))))(
  "renders the $status licence notice in $locale with every value filled in and its links",
  async ({ locale, status }) => {
    const messages = await loadNamespace<typeof licenseRevocationMessages>({ locale, namespace: LICENSE_REVOCATION_EMAIL_NAMESPACE })

    const html = await render(
      <LicenseRevocationEmail
        links={REVOCATION_LINKS}
        locale={locale}
        messages={messages}
        orderedAt={new Date("2026-11-16T09:30:00.000Z")}
        reference="SAASYLAND-0042"
        refunded={{ amount: 279.3, currency: "EUR" }}
        status={status}
        tierName="Agency"
      />,
    )

    expect(html).toContain(`lang="${locale}"`)

    for (const value of ["SAASYLAND-0042", "Agency", `href="${REVOCATION_LINKS.account}"`, `href="${REVOCATION_LINKS.licence}"`]) {
      expect(html).toContain(value)
    }

    expect(html).toContain(`href="mailto:${CONTACT_EMAIL}"`)
    expect(html).not.toMatch(/\{\w+\}|<\/?(?:licence|refunds|mail)>/u)
  },
)

const UPGRADE_NOTICE_LINKS = {
  [LICENSE_STATUS.REFUNDED]: [REVOCATION_LINKS.licence, REVOCATION_LINKS.refunds],
  [LICENSE_STATUS.REVOKED]: [REVOCATION_LINKS.licence],
}

it.each(
  I18N.SUPPORTED_LOCALES.flatMap((locale) =>
    REVOKED_LICENSE_STATUSES.map((status) => ({ locale, notice: LICENSE_UPGRADE_NOTICE[status], status })),
  ),
)("renders the $notice notice in $locale with both tiers, the machine limit and its links", async ({ locale, notice, status }) => {
  const messages = await loadNamespace<typeof licenseRevocationMessages>({ locale, namespace: LICENSE_REVOCATION_EMAIL_NAMESPACE })

  const html = await render(
    <LicenseRevocationEmail
      kept={{ machines: 3, tierName: "Core" }}
      links={REVOCATION_LINKS}
      locale={locale}
      messages={messages}
      orderedAt={new Date("2026-11-16T09:30:00.000Z")}
      reference="SAASYLAND-0043"
      refunded={{ amount: 150, currency: "USD" }}
      status={notice}
      tierName="Complete"
    />,
  )

  expect(html).toContain(`lang="${locale}"`)

  for (const value of [
    "SAASYLAND-0043",
    "Complete",
    "Core",
    "3",
    `href="${REVOCATION_LINKS.account}"`,
    ...UPGRADE_NOTICE_LINKS[status].map((link) => `href="${link}"`),
  ]) {
    expect(html).toContain(value)
  }

  expect(html).not.toMatch(/\{\w+\}|<\/?(?:licence|refunds|mail)>/u)
})

it.each(I18N.SUPPORTED_LOCALES)(
  "renders the unmatched order alert in %s with every value filled in and the link to Polar",
  async (locale) => {
    const messages = await loadNamespace<typeof unmatchedOrderAlertMessages>({ locale, namespace: UNMATCHED_ORDER_ALERT_EMAIL_NAMESPACE })
    const polarUrl = "https://polar.sh/dashboard/saasyland/sales/ord_unmatched"

    const html = await render(
      <UnmatchedOrderAlertEmail
        amount={719.2}
        currency="EUR"
        customer={{ email: "guest@example.test", name: "Grace Hopper" }}
        locale={locale}
        messages={messages}
        orderId="ord_unmatched"
        orderedAt={new Date("2026-11-16T09:30:00.000Z")}
        polarUrl={polarUrl}
        tierName="Agency"
      />,
    )

    expect(html).toContain(`lang="${locale}"`)

    for (const value of ["ord_unmatched", "Agency", "guest@example.test", "Grace Hopper", `href="${polarUrl}"`]) {
      expect(html).toContain(value)
    }

    expect(html).not.toMatch(/\{\w+\}/u)
  },
)

const SUBSCRIBER_LOCALE: SupportedLocale = "uk-UA"

it.each(I18N.SUPPORTED_LOCALES)(
  "renders the newsletter notification in %s with the subscriber's address and the language they chose",
  async (locale) => {
    const messages = await loadNamespace<typeof newsletterNotificationMessages>({ locale, namespace: NEWSLETTER_NOTIFICATION_NAMESPACE })

    const html = await render(
      <NewsletterNotificationEmail email="ada@example.test" locale={locale} messages={messages} subscriberLocale={SUBSCRIBER_LOCALE} />,
    )

    expect(html).toContain(`lang="${locale}"`)
    expect(html).toContain(messages.heading)
    expect(html).toContain(createTranslator({ locale, messages })("body", { email: "ada@example.test", locale: SUBSCRIBER_LOCALE }))
    expect(html).not.toMatch(/\{\w+\}/u)
  },
)

const STATEMENT = {
  acknowledgedAt: new Date("2026-11-16T09:30:04.000Z"),
  createdAt: new Date("2026-11-16T09:30:00.000Z"),
  email: "grace@example.test",
  name: "Grace Hopper",
  reference: "SAASYLAND-0042",
}

it.each(I18N.SUPPORTED_LOCALES)("renders the withdrawal acknowledgement in %s with the statement's content and time", async (locale) => {
  const messages = await loadNamespace<typeof withdrawalAcknowledgementMessages>({
    locale,
    namespace: WITHDRAWAL_ACKNOWLEDGEMENT_EMAIL_NAMESPACE,
  })

  const html = await render(<WithdrawalAcknowledgementEmail locale={locale} messages={messages} statement={STATEMENT} />)

  expect(html).toContain(`lang="${locale}"`)

  for (const value of [
    STATEMENT.email,
    STATEMENT.name,
    STATEMENT.reference,
    messages.content.statement,
    `href="mailto:${CONTACT_EMAIL}"`,
  ]) {
    expect(html).toContain(value)
  }

  expect(html).toContain("UTC")
  expect(html).not.toMatch(/\{\w+\}|<\/?mail>/u)
})

it.each(
  I18N.SUPPORTED_LOCALES.flatMap((locale) =>
    WITHDRAWAL_CHANNELS.flatMap((channel) => WITHDRAWAL_ELIGIBILITIES.map((eligibility) => ({ channel, eligibility, locale }))),
  ),
)(
  "renders the withdrawal notification in $locale for a $channel statement with terms $eligibility",
  async ({ channel, eligibility, locale }) => {
    const messages = await loadNamespace<typeof withdrawalNotificationMessages>({
      locale,
      namespace: WITHDRAWAL_NOTIFICATION_EMAIL_NAMESPACE,
    })
    const accountUrl = "https://example.com/admin/users/grace"
    const polarUrl = "https://polar.sh/dashboard/saasyland/sales/ord_withdrawn"

    const html = await render(
      <WithdrawalNotificationEmail
        accountUrl={accountUrl}
        deadline={new Date("2026-11-30T09:30:00.000Z")}
        locale={locale}
        messages={messages}
        polarUrl={polarUrl}
        statement={{ ...STATEMENT, channel, eligibility }}
        tierName="Agency"
      />,
    )

    expect(html).toContain(`lang="${locale}"`)

    for (const value of [STATEMENT.email, STATEMENT.name, STATEMENT.reference, "Agency", `href="${accountUrl}"`, `href="${polarUrl}"`]) {
      expect(html).toContain(value)
    }

    expect(html).not.toMatch(/\{\w+\}/u)
  },
)
