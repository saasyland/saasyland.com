import type { ReactElement } from "react"

import { render } from "react-email"
import { type Messages, createTranslator } from "use-intl"
import { describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { CLI } from "~/src/modules/_core/constants/cli"
import { TESTING } from "~/src/modules/_core/constants/testing"
import { INVITATION } from "~/src/modules/invitation/invitation.constants"
import { LICENSE } from "~/src/modules/license/license.constants"
import { WITHDRAWAL } from "~/src/modules/withdrawal/withdrawal.constants"

import { textParagraphs } from "~/src/lib/text/rich-text"

import unmatchedMessages from "~/messages/en-US/emails.unmatched-order-alert-email.json"
import withdrawalMessages from "~/messages/en-US/emails.withdrawal-notification-email.json"
import { APP_DOMAIN, APP_NAME, CONTACT_EMAIL } from "~/src/presentation/branding"
import { EmailTranslations } from "~/src/presentation/emails/_components/email-translations"
import { ChangeEmailConfirmationEmail } from "~/src/presentation/emails/change-email-confirmation-email"
import { DeleteAccountEmail } from "~/src/presentation/emails/delete-account-email"
import { ExistingAccountEmail } from "~/src/presentation/emails/existing-account-email"
import { InvitationEmail } from "~/src/presentation/emails/invitation-email"
import { LicenseRevocationEmail } from "~/src/presentation/emails/license-revocation-email"
import { NewsletterConfirmationEmail } from "~/src/presentation/emails/newsletter-confirmation-email"
import { NewsletterIssueEmail } from "~/src/presentation/emails/newsletter-issue-email"
import { NewsletterNotificationEmail } from "~/src/presentation/emails/newsletter-notification-email"
import { PasswordChangedEmail } from "~/src/presentation/emails/password-changed-email"
import { PurchaseConfirmationEmail } from "~/src/presentation/emails/purchase-confirmation-email"
import { RepeatedSignUpEmail } from "~/src/presentation/emails/repeated-sign-up-email"
import { ResetPasswordEmail } from "~/src/presentation/emails/reset-password-email"
import { UnmatchedOrderAlertEmail } from "~/src/presentation/emails/unmatched-order-alert-email"
import { VerifyEmail } from "~/src/presentation/emails/verify-email"
import { WithdrawalAcknowledgementEmail } from "~/src/presentation/emails/withdrawal-acknowledgement-email"
import { WithdrawalNotificationEmail } from "~/src/presentation/emails/withdrawal-notification-email"
import { ROUTES } from "~/src/routes"

const SITE = "https://example.com"
const ACTION = `${SITE}/action?token=example`
const ACCOUNT = `${SITE}/admin/users/grace`
const COURSES = `${SITE}/courses`
const RESET = `${SITE}/reset`
const POLAR = "https://polar.sh/dashboard/saasyland/sales/ord_example"
const REFUND_DEADLINE = new Date("2026-11-30T09:30:00.000Z")

const ORDER = {
  orderedAt: new Date("2026-11-16T09:30:00.000Z"),
  reference: "SAASYLAND-0042",
  tierName: "Agency",
}

const PAYMENT = {
  ...ORDER,
  amount: 279.3,
  baseUrl: SITE,
  currency: TESTING.CURRENCY.EURO,
} as const

const PURCHASE = {
  ...PAYMENT,
  refundDeadline: REFUND_DEADLINE,
  steps: [{ link: "Open the courses", text: "Your licence includes the courses.", url: COURSES }],
}

const KEPT = { fromTier: "Core", machines: 3 }

const STATEMENT = {
  acknowledgedAt: new Date("2026-11-16T09:30:04.000Z"),
  channel: WITHDRAWAL.CHANNEL.ACCOUNT,
  createdAt: new Date("2026-11-16T09:30:00.000Z"),
  eligibility: WITHDRAWAL.ELIGIBILITY.STATUTORY_WITHDRAWAL,
  email: "grace@example.test",
  name: "Grace Hopper",
  reference: "SAASYLAND-0042",
}

const SUBSCRIBER = { email: "ada@example.test", locale: I18N.SUPPORTED_LOCALE.UK_UA }

const LEFT_OPEN = /\{\w+\}|&lt;/u

const link = (url: string): string => `href="${url}"`

const translator = (locale: I18n["locale"]) => createTranslator<Messages>({ locale, messages: getTestMessages(locale) })

const renderEmail = ({ email, locale = I18N.DEFAULT_LOCALE }: { readonly email: ReactElement; readonly locale?: I18n["locale"] }) =>
  render(
    <EmailTranslations locale={locale} messages={getTestMessages(locale)}>
      {email}
    </EmailTranslations>,
  )

describe.each(I18N.SUPPORTED_LOCALES)("the emails about an account and the newsletter in %s", (locale) => {
  const t = translator(locale)
  const hours = AUTH.EMAIL_LINK_LIFETIME_HOURS

  it.each([
    {
      email: <ChangeEmailConfirmationEmail confirmUrl={ACTION} name="Ada" newEmail="ada@example.test" />,
      name: "email change confirmation",
      shown: ["Ada", "ada@example.test", link(ACTION), APP_NAME],
    },
    {
      email: <DeleteAccountEmail confirmUrl={ACTION} name="Ada" />,
      name: "account deletion confirmation",
      shown: ["Ada", link(ACTION), APP_NAME],
    },
    {
      email: (
        <ExistingAccountEmail
          name="Ada"
          providers={[AUTH.PROVIDER.CREDENTIAL, AUTH.PROVIDER.GITHUB]}
          resetPasswordUrl={RESET}
          signInUrl={ACTION}
        />
      ),
      name: "existing account notice",
      shown: ["Ada", "GitHub", link(ACTION), link(RESET), APP_NAME],
    },
    {
      email: <InvitationEmail acceptUrl={ACTION} inviter="Ada Lovelace" role={AUTH.ROLE.EDITOR} />,
      name: "invitation",
      shown: ["Ada Lovelace", link(ACTION), APP_NAME],
    },
    {
      email: <NewsletterConfirmationEmail confirmUrl={ACTION} />,
      name: "newsletter confirmation",
      shown: [link(ACTION)],
    },
    {
      email: (
        <NewsletterIssueEmail
          paragraphs={textParagraphs("First paragraph\n\nSecond\nparagraph")}
          subject="Issue one"
          unsubscribeUrl={ACTION}
        />
      ),
      name: "newsletter issue",
      shown: ["Issue one", "First paragraph", link(ACTION), APP_DOMAIN],
    },
    {
      email: <NewsletterNotificationEmail subscriber={SUBSCRIBER} />,
      name: "newsletter notification",
      shown: [t("emails.newsletter-notification-email.heading"), t("emails.newsletter-notification-email.body", SUBSCRIBER)],
    },
    {
      email: <PasswordChangedEmail name="Ada" resetPasswordUrl={RESET} signInUrl={ACTION} />,
      name: "password change notice",
      shown: ["Ada", link(ACTION), link(RESET), link(`mailto:${CONTACT_EMAIL}`)],
    },
    {
      email: <RepeatedSignUpEmail verifyUrl={ACTION} />,
      name: "repeated sign-up notice",
      shown: [link(ACTION), APP_NAME],
    },
    {
      email: <ResetPasswordEmail name="Ada" resetPasswordUrl={ACTION} />,
      name: "password reset",
      shown: ["Ada", link(ACTION), APP_NAME],
    },
    {
      email: <VerifyEmail name="Ada" verifyUrl={ACTION} />,
      name: "address verification",
      shown: ["Ada", link(ACTION), APP_NAME],
    },
  ])("fill in the $name and leave no placeholder", async ({ email, shown }) => {
    const html = await renderEmail({ email, locale })

    expect(html).toContain(`lang="${locale}"`)
    expect(shown.filter((text) => !html.includes(text))).toStrictEqual([])
    expect(html).not.toMatch(LEFT_OPEN)
  })

  it.each([
    {
      email: <ChangeEmailConfirmationEmail confirmUrl={ACTION} name="Ada" newEmail="ada@example.test" />,
      expiry: t("emails.change-email-confirmation-email.expiry", { hours }),
      fallback: t("emails.change-email-confirmation-email.fallback"),
      name: "email change",
    },
    {
      email: <RepeatedSignUpEmail verifyUrl={ACTION} />,
      expiry: t("emails.repeated-sign-up-email.expiry", { hours }),
      fallback: t("emails.repeated-sign-up-email.fallback"),
      name: "repeated sign-up",
    },
    {
      email: <ResetPasswordEmail name="Ada" resetPasswordUrl={ACTION} />,
      expiry: t("emails.reset-password-email.expiry", { hours }),
      fallback: t("emails.reset-password-email.fallback"),
      name: "password reset",
    },
    {
      email: <VerifyEmail name="Ada" verifyUrl={ACTION} />,
      expiry: t("emails.verify-email.expiry", { hours }),
      fallback: t("emails.verify-email.fallback"),
      name: "address verification",
    },
  ])("say how long the $name link works, and give it as a button and as text to copy", async ({ email, expiry, fallback }) => {
    const html = await renderEmail({ email, locale })

    expect(html).toContain(expiry)
    expect(html).toContain(fallback)
    expect(html.split(link(ACTION))).toHaveLength(3)
  })
})

describe.each(I18N.SUPPORTED_LOCALES)("the emails about an order, a licence and a withdrawal in %s", (locale) => {
  const t = translator(locale)

  const page = (pathname: string): string => link(`${SITE}${localizePathname({ locale, pathname })}`)

  const purchase = [
    ORDER.reference,
    ORDER.tierName,
    link(COURSES),
    page(ROUTES.APP.LICENSE),
    page(ROUTES.DOCS.CLI),
    page(ROUTES.LICENCE),
    page(ROUTES.REFUNDS),
    page(ROUTES.TERMS),
    page(ROUTES.WITHDRAWAL),
    ...CLI.SETUP_LINES.map(({ command }) => command),
  ]

  it.each([
    {
      email: <PurchaseConfirmationEmail {...PURCHASE} withdrawalConsent />,
      name: "purchase confirmation with consent to immediate supply",
      shown: purchase,
    },
    {
      email: <PurchaseConfirmationEmail {...PURCHASE} withdrawalConsent={false} />,
      name: "purchase confirmation without consent to immediate supply",
      shown: purchase,
    },
    {
      email: <LicenseRevocationEmail {...PAYMENT} status={LICENSE.STATUS.REFUNDED} />,
      name: "refunded licence",
      shown: [
        ORDER.reference,
        ORDER.tierName,
        page(ROUTES.APP.LICENSE),
        page(ROUTES.LICENCE),
        page(ROUTES.REFUNDS),
        link(`mailto:${CONTACT_EMAIL}`),
      ],
    },
    {
      email: <LicenseRevocationEmail {...PAYMENT} status={LICENSE.STATUS.REVOKED} />,
      name: "revoked licence",
      shown: [ORDER.reference, ORDER.tierName, page(ROUTES.APP.LICENSE), page(ROUTES.LICENCE), link(`mailto:${CONTACT_EMAIL}`)],
    },
    {
      email: <LicenseRevocationEmail {...PAYMENT} kept={KEPT} status={LICENSE.UPGRADE_NOTICE[LICENSE.STATUS.REFUNDED]} />,
      name: "refunded upgrade",
      shown: [
        ORDER.reference,
        ORDER.tierName,
        KEPT.fromTier,
        `${KEPT.machines}`,
        page(ROUTES.APP.LICENSE),
        page(ROUTES.LICENCE),
        page(ROUTES.REFUNDS),
      ],
    },
    {
      email: <LicenseRevocationEmail {...PAYMENT} kept={KEPT} status={LICENSE.UPGRADE_NOTICE[LICENSE.STATUS.REVOKED]} />,
      name: "revoked upgrade",
      shown: [ORDER.reference, ORDER.tierName, KEPT.fromTier, `${KEPT.machines}`, page(ROUTES.APP.LICENSE), page(ROUTES.LICENCE)],
    },
    {
      email: (
        <UnmatchedOrderAlertEmail
          amount={719.2}
          currency={TESTING.CURRENCY.EURO}
          customer={{ email: "grace@example.test", name: "Grace Hopper" }}
          orderedAt={ORDER.orderedAt}
          orderId="ord_example"
          polarUrl={POLAR}
          tierName={ORDER.tierName}
        />
      ),
      name: "unmatched order alert",
      shown: ["ord_example", ORDER.tierName, "grace@example.test", "Grace Hopper", link(POLAR)],
    },
    {
      email: <WithdrawalAcknowledgementEmail statement={STATEMENT} />,
      name: "withdrawal acknowledgement",
      shown: [
        STATEMENT.name,
        STATEMENT.email,
        STATEMENT.reference,
        t("emails.withdrawal-acknowledgement-email.content.statement"),
        I18N.DEFAULT_TIMEZONE,
        link(`mailto:${CONTACT_EMAIL}`),
      ],
    },
  ])("fill in the $name and leave no placeholder", async ({ email, shown }) => {
    const html = await renderEmail({ email, locale })

    expect(html).toContain(`lang="${locale}"`)
    expect(shown.filter((text) => !html.includes(text))).toStrictEqual([])
    expect(html).not.toMatch(LEFT_OPEN)
  })

  it.each(WITHDRAWAL.CHANNELS.flatMap((channel) => WITHDRAWAL.ELIGIBILITIES.map((eligibility) => ({ channel, eligibility }))))(
    "tell the owner about a withdrawal through $channel whose terms are $eligibility",
    async ({ channel, eligibility }) => {
      const html = await renderEmail({
        email: (
          <WithdrawalNotificationEmail
            accountUrl={ACCOUNT}
            deadline={REFUND_DEADLINE}
            polarUrl={POLAR}
            statement={{ ...STATEMENT, channel, eligibility }}
            tierName={ORDER.tierName}
          />
        ),
        locale,
      })
      const shown = [STATEMENT.name, STATEMENT.email, STATEMENT.reference, ORDER.tierName, link(ACCOUNT), link(POLAR)]

      expect(html).toContain(`lang="${locale}"`)
      expect(shown.filter((text) => !html.includes(text))).toStrictEqual([])
      expect(html).not.toMatch(LEFT_OPEN)
    },
  )
})

describe("the emails in English", () => {
  const t = translator(I18N.DEFAULT_LOCALE)

  it.each(AUTH.ROLES)("invites the recipient as %s and says who invites and how long the link works", async (id) => {
    const inviter = "Ada Lovelace"
    const role = t(`emails.invitation-email.roles.${id}`)
    const html = await renderEmail({ email: <InvitationEmail acceptUrl={ACTION} inviter={inviter} role={id} /> })
    const shown = [
      t("emails.invitation-email.preview", { appName: APP_NAME, inviter }),
      t("emails.invitation-email.heading", { appName: APP_NAME }),
      t("emails.invitation-email.body", { appName: APP_NAME, inviter, role }),
      t("emails.invitation-email.button"),
      t("emails.invitation-email.expiry", { days: INVITATION.LIFETIME_DAYS }),
      t("emails.invitation-email.footer"),
    ]

    expect(shown.filter((text) => !html.includes(text))).toStrictEqual([])
  })

  it("names no sign-in method for an account that has none", async () => {
    const html = await renderEmail({
      email: <ExistingAccountEmail name="Ada" providers={[]} resetPasswordUrl={RESET} signInUrl={ACTION} />,
    })

    expect(html).toContain(t("emails.existing-account-email.button"))
    expect(html).not.toContain("You can sign in with")
  })

  it("previews the subject of a newsletter issue without a paragraph", async () => {
    const html = await renderEmail({ email: <NewsletterIssueEmail paragraphs={[]} subject="Only a subject" unsubscribeUrl={ACTION} /> })

    expect(html).toMatch(/data-skip-in-text="true"[^>]*>Only a subject/u)
  })

  it("says what a customer of an unmatched order did not give", async () => {
    const html = await renderEmail({
      email: (
        <UnmatchedOrderAlertEmail
          amount={719.2}
          currency={TESTING.CURRENCY.EURO}
          customer={{ email: null, name: null }}
          orderedAt={ORDER.orderedAt}
          orderId="ord_example"
          polarUrl={POLAR}
          tierName={ORDER.tierName}
        />
      ),
    })

    expect(html.split(unmatchedMessages.notGiven)).toHaveLength(3)
  })

  it("links a public withdrawal without a licence to no account and no order, and says that no acknowledgement went out", async () => {
    const html = await renderEmail({
      email: (
        <WithdrawalNotificationEmail
          deadline={REFUND_DEADLINE}
          statement={{
            ...STATEMENT,
            acknowledgedAt: null,
            channel: WITHDRAWAL.CHANNEL.PUBLIC,
            eligibility: WITHDRAWAL.ELIGIBILITY.UNMATCHED,
          }}
        />
      ),
    })

    expect(html).toContain(withdrawalMessages.licence.unmatched)
    expect(html).toContain(withdrawalMessages.acknowledgement.notSent)
    expect(html).not.toContain("href=")
  })
})
