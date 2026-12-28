import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"
import { createHash } from "node:crypto"
import { createTranslator } from "use-intl"
import { assert, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { formatterFor } from "~/src/integrations/use-intl/i18n.format"

import { TESTING } from "~/src/modules/_core/constants/testing"
import { LICENSE } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import type { License } from "~/src/modules/license/license.types"
import { sendLicenseRevocationEmail } from "~/src/modules/license/use-cases/send-license-revocation-email"
import { ORDER } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"
import { user } from "~/src/modules/user/user.schema"

import { createPolarOrder } from "~/src/lib/testing/mocks/polar"
import { getSentEmails } from "~/src/lib/testing/mocks/resend"

import plMessages from "~/messages/pl-PL/emails.license-revocation-email.json"
import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const RECIPIENT = "revoked@example.test"
const BUYER = { email: RECIPIENT, id: "revocation-buyer" }
const INVOICE_NUMBER = "SAASYLAND-0007"
const ORIGIN = "http://127.0.0.1:3000"
const REFUNDED = { refunded_amount: 32_975, refunded_tax_amount: 6925, total_amount: 39_900 }

vi.mock(import("@tanstack/react-start/server-only"), () => ({}))

const polarOrder = (fields: Partial<models.Order> = {}): models.Order =>
  createPolarOrder({
    externalCustomerId: BUYER.id,
    overrides: { created_at: "2026-09-24T10:00:00.000Z", currency: POLAR.PRICE.CURRENCY, ...fields },
    productId: env.POLAR_PRODUCT_ID_COMPLETE,
  })

const holdLicense = async ({
  polarOrderId,
  status,
}: {
  readonly polarOrderId: Order["select"]["id"]
  readonly status: License["select"]["status"]
}): Promise<void> => {
  await db
    .insert(license)
    .values({ id: crypto.randomUUID(), polarCustomerId: "cus_1", polarOrderId, status, tier: LICENSE.TIER.COMPLETE, userId: BUYER.id })
}

const spaced = (text: string): string => text.replaceAll(/\s+/gu, " ")

const onlyEmail = () => {
  const [email, ...others] = getSentEmails(RECIPIENT)

  expect(others).toStrictEqual([])

  assert(email, `No email was sent to ${RECIPIENT}`)

  return { ...email, subject: spaced(email.subject), text: spaced(email.html) }
}

const keyOf = ({ orderId, purpose }: { readonly orderId: Order["select"]["id"]; readonly purpose: string }): string =>
  `${purpose}/${createHash("sha256").update(orderId).digest("hex")}`

beforeEach(async () => {
  await db.delete(license)
  await db.delete(user)
  await db.insert(user).values({ email: RECIPIENT, id: BUYER.id, name: "Buyer" })
})

describe("the refund notice", () => {
  it("tells the buyer once that the refund ends the licence, with the amount refunded and its tax and every link", async () => {
    const order = polarOrder({
      ...REFUNDED,
      invoice_number: INVOICE_NUMBER,
      metadata: { [ORDER.CHECKOUT.METADATA.LOCALE]: I18N.SUPPORTED_LOCALE.EN_US },
      status: POLAR.ORDER_STATUS.REFUNDED,
    })
    await holdLicense({ polarOrderId: order.id, status: LICENSE.STATUS.REFUNDED })

    await sendLicenseRevocationEmail({ polarOrderId: order.id, recipient: BUYER, status: LICENSE.STATUS.REFUNDED })
    await sendLicenseRevocationEmail({ polarOrderId: order.id, recipient: BUYER, status: LICENSE.STATUS.REFUNDED })

    const email = onlyEmail()

    expect(email).toMatchObject({
      idempotencyKey: keyOf({ orderId: order.id, purpose: LICENSE.EMAIL_PURPOSE.REFUND_NOTICE }),
      subject: "Your SaaSy Land Complete licence was refunded",
      to: [RECIPIENT],
    })
    expect(email.html).toContain('lang="en-US"')
    expect(email.text).toContain("Your Complete licence was refunded")
    expect(email.text).toContain(`We refunded $399.00 for order ${INVOICE_NUMBER} of Sep 24, 2026.`)
    expect(email.text).toContain("The refund ends the licence for this purchase: its key no longer works, so the CLI refuses it")

    for (const href of [ROUTES.APP.LICENSE, ROUTES.LICENCE, ROUTES.REFUNDS].map((path) => `${ORIGIN}${path}`)) {
      expect(email.html).toContain(`href="${href}"`)
    }

    expect(email.text).toContain(`If the button does not work, open this link:<br/><a href="${ORIGIN}${ROUTES.APP.LICENSE}"`)
    expect(email.html).toContain(`href="mailto:${CONTACT_EMAIL}"`)
  })

  it("writes in the language of the checkout, with its tier name, date and amount", async () => {
    const order = polarOrder({
      ...REFUNDED,
      currency: TESTING.POLAR_CURRENCY.EURO,
      invoice_number: INVOICE_NUMBER,
      metadata: { [ORDER.CHECKOUT.METADATA.LOCALE]: I18N.SUPPORTED_LOCALE.PL_PL },
      status: POLAR.ORDER_STATUS.REFUNDED,
    })
    await holdLicense({ polarOrderId: order.id, status: LICENSE.STATUS.REFUNDED })
    const format = formatterFor(I18N.SUPPORTED_LOCALE.PL_PL)
    const details = createTranslator({ locale: I18N.SUPPORTED_LOCALE.PL_PL, messages: plMessages })("refunded.details", {
      amount: format.number(399, { ...I18N.FORMATS.number.currency, currency: TESTING.CURRENCY.EURO }),
      date: format.dateTime(new Date(order.created_at), I18N.FORMATS.dateTime.calendarDate),
      reference: INVOICE_NUMBER,
    })

    await sendLicenseRevocationEmail({ polarOrderId: order.id, recipient: BUYER, status: LICENSE.STATUS.REFUNDED })

    const email = onlyEmail()

    expect(email.subject).toBe("Zwróciliśmy pieniądze za licencję SaaSy Land na pakiet Komplet")
    expect(email.html).toContain('lang="pl-PL"')
    expect(email.text).toContain(spaced(details))
    expect(email.html).toContain(`href="${ORIGIN}/pl-PL${ROUTES.APP.LICENSE}"`)
    expect(email.html).toContain(`href="${ORIGIN}/pl-PL${ROUTES.REFUNDS}"`)
  })
})

describe("the revocation notice", () => {
  it("tells the buyer in English that the licence no longer works, naming the order by its Polar ID before it has an invoice", async () => {
    const order = polarOrder()
    await holdLicense({ polarOrderId: order.id, status: LICENSE.STATUS.REVOKED })

    await sendLicenseRevocationEmail({ polarOrderId: order.id, recipient: BUYER, status: LICENSE.STATUS.REVOKED })

    const email = onlyEmail()

    expect(email).toMatchObject({
      idempotencyKey: keyOf({ orderId: order.id, purpose: LICENSE.EMAIL_PURPOSE.REVOCATION_NOTICE }),
      subject: "Your SaaSy Land Complete licence is no longer active",
    })
    expect(email.html).toContain(`lang="${I18N.DEFAULT_LOCALE}"`)
    expect(email.text).toContain(`The licence from order ${order.id} of Sep 24, 2026 has been revoked, so its key no longer works`)
    expect(email.html).toContain(`href="${ORIGIN}${ROUTES.LICENCE}"`)
    expect(email.text).not.toContain("refunded")
  })

  it("leaves a key that Polar revoked because the order was refunded to the refund notice", async () => {
    const order = polarOrder({ ...REFUNDED, status: POLAR.ORDER_STATUS.REFUNDED })
    await holdLicense({ polarOrderId: order.id, status: LICENSE.STATUS.REVOKED })

    await sendLicenseRevocationEmail({ polarOrderId: order.id, recipient: BUYER, status: LICENSE.STATUS.REVOKED })

    expect(getSentEmails(RECIPIENT)).toStrictEqual([])
  })
})

describe("no notice", () => {
  it.each([
    { held: LICENSE.STATUS.ACTIVE, sent: LICENSE.STATUS.REVOKED, when: "the licence is still active" },
    { held: LICENSE.STATUS.REFUNDED, sent: LICENSE.STATUS.REVOKED, when: "a refunded licence's key is revoked" },
    { held: LICENSE.STATUS.REVOKED, sent: LICENSE.STATUS.REFUNDED, when: "the licence was revoked, not refunded" },
  ] as const)("is sent when $when", async ({ held, sent }) => {
    const order = polarOrder({ status: POLAR.ORDER_STATUS.REFUNDED })
    await holdLicense({ polarOrderId: order.id, status: held })

    await sendLicenseRevocationEmail({ polarOrderId: order.id, recipient: BUYER, status: sent })

    expect(getSentEmails(RECIPIENT)).toStrictEqual([])
  })

  it("is sent for an order that is not the licence's, such as a refunded upgrade, or to an account without a licence", async () => {
    const licensed = polarOrder()
    const upgrade = polarOrder({ status: POLAR.ORDER_STATUS.REFUNDED })

    await sendLicenseRevocationEmail({ polarOrderId: licensed.id, recipient: BUYER, status: LICENSE.STATUS.REFUNDED })
    await holdLicense({ polarOrderId: licensed.id, status: LICENSE.STATUS.REFUNDED })
    await sendLicenseRevocationEmail({ polarOrderId: upgrade.id, recipient: BUYER, status: LICENSE.STATUS.REFUNDED })

    expect(getSentEmails(RECIPIENT)).toStrictEqual([])
  })
})
