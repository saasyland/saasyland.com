import type { models } from "@polar-sh/sdk/2026-10"
import { createHash } from "node:crypto"
import { createTranslator } from "use-intl"
import { assert, describe, expect, it, vi } from "vite-plus/test"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { formatterFor } from "~/src/integrations/use-intl/i18n.format"

import { CLI } from "~/src/modules/_core/constants/cli"
import { HTTP } from "~/src/modules/_core/constants/http"
import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import { TESTING } from "~/src/modules/_core/constants/testing"
import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { sendPurchaseConfirmationEmail } from "~/src/modules/license/use-cases/send-purchase-confirmation-email"
import { ORDER } from "~/src/modules/order/order.constants"

import { getSentEmails } from "~/src/lib/testing/mocks/resend"

import enMessages from "~/messages/en-US/emails.purchase-confirmation-email.json"
import coursesStep from "~/messages/en-US/purchase-email.courses.json"
import plMessages from "~/messages/pl-PL/emails.purchase-confirmation-email.json"
import plCoursesStep from "~/messages/pl-PL/purchase-email.courses.json"
import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const RECIPIENT = "buyer@example.test"
const BUYER = { email: RECIPIENT, id: "buyer-1" }
const ORDER_ID = "6f1c2c4e-0f63-4a4b-9a7e-1f6d2f0c9b11"
const INVOICE_NUMBER = "SAASYLAND-0001"
const ORIGIN = "http://127.0.0.1:3000"

vi.mock(import("@tanstack/react-start/server-only"), () => ({}))
vi.mock(import("~/src/modules/license/use-cases/holds-course-license"), async (importOriginal) => ({
  ...(await importOriginal()),
  holdsCourseLicense: (userId: string) => Promise.resolve(userId === BUYER.id),
}))

const order = (fields: Partial<models.Order> = {}) => ({
  created_at: "2026-09-24T10:00:00.000Z",
  currency: POLAR.PRICE.CURRENCY,
  id: ORDER_ID,
  invoice_number: INVOICE_NUMBER,
  metadata: { [ORDER.CHECKOUT.METADATA.LOCALE]: I18N.SUPPORTED_LOCALE.EN_US },
  total_amount: 39_900,
  ...fields,
})

const spaced = (text: string): string => text.replaceAll(/\s+/gu, " ")

const onlyEmail = () => {
  const [email, ...others] = getSentEmails(RECIPIENT)

  expect(others).toStrictEqual([])

  assert(email, `No email was sent to ${RECIPIENT}`)

  return { ...email, subject: spaced(email.subject), text: spaced(email.html) }
}

describe("the purchase confirmation", () => {
  it("confirms an English purchase with consent to immediate supply, once per order", async () => {
    const paid = order()

    await sendPurchaseConfirmationEmail({ order: paid, recipient: BUYER, tier: LICENSE.TIER.COMPLETE, withdrawalConsent: true })
    await sendPurchaseConfirmationEmail({ order: paid, recipient: BUYER, tier: LICENSE.TIER.COMPLETE, withdrawalConsent: true })

    const email = onlyEmail()

    expect(email).toMatchObject({
      idempotencyKey: `${LICENSE.EMAIL_PURPOSE.PURCHASE_CONFIRMATION}/${createHash("sha256").update(ORDER_ID).digest("hex")}`,
      subject: "Your SaaSy Land Complete licence",
      to: [RECIPIENT],
    })
    expect(email.html).toContain('lang="en-US"')
    expect(email.text).toContain("Thank you for buying Complete")
    expect(email.text).toContain(`Order ${INVOICE_NUMBER} · Sep 24, 2026 · SaaSy Land Complete licence · $399.00 paid.`)
    expect(email.text).toContain(
      `acknowledged that you lose your right of withdrawal, which lasts ${REFUND_TERMS.WITHDRAWAL_DAYS} days, once supply begins.`,
    )
    expect(email.text).not.toContain("without giving a reason")
    expect(email.text).toContain(
      "You can still get a full refund until Oct 8, 2026, 10:00 AM UTC if you have not generated a project with the CLI or opened a paid lesson.",
    )
    expect(email.text).toContain("in force on Sep 24, 2026 apply to this purchase.")

    for (const path of [ROUTES.APP.LICENSE, ROUTES.DOCS.CLI, ROUTES.TERMS, ROUTES.LICENCE, ROUTES.REFUNDS, ROUTES.WITHDRAWAL]) {
      expect(email.html).toContain(`href="${ORIGIN}${path}"`)
    }

    expect(email.html).toContain(`href="mailto:${CONTACT_EMAIL}"`)
  })

  it("brands the email and ends with the steps from the key to a first project, with the link written out", async () => {
    await sendPurchaseConfirmationEmail({ order: order(), recipient: BUYER, tier: LICENSE.TIER.COMPLETE, withdrawalConsent: true })

    const { html, text } = onlyEmail()

    expect(text).toContain("SaaSy Land")
    expect(text).toContain("Get started")
    expect(text).toContain("Open your licence")
    expect(text).toContain(`If the button does not work, open this link:<br/><a href="${ORIGIN}/app/license"`)

    for (const { command } of CLI.SETUP_LINES) {
      expect(html).toContain(command)
    }

    expect(text).toContain(`the refund within ${REFUND_TERMS.WITHDRAWAL_DAYS} days no longer applies after it`)
    expect(text).toContain(coursesStep.text)
    expect(html).toContain(`href="${ORIGIN}${ROUTES.COURSES.INDEX}"`)
  })

  it("leaves out the courses for a buyer whose licence does not include them", async () => {
    await sendPurchaseConfirmationEmail({
      order: order(),
      recipient: { email: RECIPIENT, id: "buyer-2" },
      tier: LICENSE.TIER.CORE,
      withdrawalConsent: true,
    })

    expect(onlyEmail().text).not.toContain(coursesStep.text)
  })

  it("confirms the statutory right of withdrawal when the order carries no consent", async () => {
    await sendPurchaseConfirmationEmail({ order: order(), recipient: BUYER, tier: LICENSE.TIER.CORE, withdrawalConsent: false })

    const { text } = onlyEmail()

    expect(text).toContain(
      `You can withdraw from this purchase within ${REFUND_TERMS.WITHDRAWAL_DAYS} days of the order date without giving a reason: use <a href="${ORIGIN}${ROUTES.WITHDRAWAL}"`,
    )
    expect(text).toContain(`or write to <a href="mailto:${CONTACT_EMAIL}"`)
    expect(text).not.toContain("the right of withdrawal does not apply")
  })
})

describe("the purchase confirmation per checkout and tier", () => {
  it("writes in the language of the checkout, with its tier names, dates, amount and links", async () => {
    const paid = order({
      currency: "jpy",
      metadata: { [ORDER.CHECKOUT.METADATA.LOCALE]: I18N.SUPPORTED_LOCALE.PL_PL },
      total_amount: 59_800,
    })
    const t = createTranslator({ locale: I18N.SUPPORTED_LOCALE.PL_PL, messages: plMessages })
    const format = formatterFor(I18N.SUPPORTED_LOCALE.PL_PL)
    const date = format.dateTime(new Date(paid.created_at), I18N.FORMATS.dateTime.calendarDate)
    const amount = format.number(59_800, { ...I18N.FORMATS.number.currency, currency: TESTING.CURRENCY.YEN })
    const details = spaced(t("details", { amount, date, reference: INVOICE_NUMBER, tier: "Komplet" }))
    const waived = spaced(t("withdrawal.waived", { days: REFUND_TERMS.WITHDRAWAL_DAYS }))

    await sendPurchaseConfirmationEmail({ order: paid, recipient: BUYER, tier: LICENSE.TIER.COMPLETE, withdrawalConsent: true })

    const email = onlyEmail()

    expect(email.subject).toBe("Twoja licencja SaaSy Land na pakiet Komplet")
    expect(email.html).toContain('lang="pl-PL"')
    expect(email.text).toContain(details)
    expect(email.text).toContain(waived)
    expect(email.html).toContain(`href="${ORIGIN}/pl-PL/app/license"`)
    expect(email.html).toContain(`href="${ORIGIN}/pl-PL/refunds"`)
    expect(email.html).toContain(`href="${ORIGIN}/pl-PL/withdrawal"`)
    expect(email.html).toContain(`href="${ORIGIN}/pl-PL${ROUTES.COURSES.INDEX}"`)
    expect(email.text).toContain(plCoursesStep.text)
  })

  it.each([
    ["no locale", {}],
    ["a locale the site does not speak", { [ORDER.CHECKOUT.METADATA.LOCALE]: "xx-XX" }],
  ])("writes in English to an order with %s, naming it by its Polar ID before it has an invoice", async (_case, metadata) => {
    await sendPurchaseConfirmationEmail({
      order: order({ invoice_number: null, metadata }),
      recipient: BUYER,
      tier: LICENSE.TIER.AGENCY,
      withdrawalConsent: true,
    })

    const email = onlyEmail()

    expect(email.html).toContain(`lang="${I18N.DEFAULT_LOCALE}"`)
    expect(email.subject).toBe("Your SaaSy Land Agency licence")
    expect(email.text).toContain(`Order ${ORDER_ID} ·`)
  })

  it.each<[License["select"]["tier"], readonly string[]]>([
    [LICENSE.TIER.CORE, []],
    [LICENSE.TIER.COMPLETE, ["Email priority support"]],
    [LICENSE.TIER.AGENCY, ["Email priority support", "Book the call"]],
  ])("tells a %s buyer how to claim the support the tier includes", async (tier, actions) => {
    await sendPurchaseConfirmationEmail({ order: order(), recipient: BUYER, tier, withdrawalConsent: true })

    const { html, text } = onlyEmail()
    for (const action of ["Email priority support", "Book the call"]) {
      expect(text.includes(action)).toBe(actions.includes(action))
    }

    expect(text.includes(`write to ${CONTACT_EMAIL} from the address you sign in with`)).toBe(actions.length > 0)
    expect(html.includes(`href="mailto:${CONTACT_EMAIL}?subject=Architecture%20call%2C%20Agency%20licence"`)).toBe(actions.length > 1)
  })

  it("throws when Resend refuses the email, so the webhook fails and Polar delivers the order again", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<() => Promise<Response>>(() =>
        Promise.resolve(
          Response.json(
            { message: "Resend is unavailable", name: "application_error", statusCode: HTTP.STATUS.INTERNAL_SERVER_ERROR },
            { status: HTTP.STATUS.INTERNAL_SERVER_ERROR },
          ),
        ),
      ),
    )

    await expect(
      sendPurchaseConfirmationEmail({ order: order(), recipient: BUYER, tier: LICENSE.TIER.CORE, withdrawalConsent: true }),
    ).rejects.toThrow(
      `Failed to send "${formattedText({ message: enMessages.subject, values: { tier: "Core" } })}" for ${LICENSE.EMAIL_PURPOSE.PURCHASE_CONFIRMATION}`,
    )
  })
})
