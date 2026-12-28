import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"
import { createHash } from "node:crypto"
import { assert, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { TESTING } from "~/src/modules/_core/constants/testing"
import { LICENSE } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import type { License } from "~/src/modules/license/license.types"
import { sendUpgradeRevocationEmail } from "~/src/modules/license/use-cases/send-upgrade-revocation-email"
import { ORDER } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"
import { user } from "~/src/modules/user/user.schema"

import { createPolarOrder } from "~/src/lib/testing/mocks/polar"
import { getSentEmails } from "~/src/lib/testing/mocks/resend"

import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const RECIPIENT = "upgraded@example.test"
const BUYER = { email: RECIPIENT, id: "upgrade-buyer" }
const ORIGINAL_ORDER = "original-order"
const INVOICE_NUMBER = "SAASYLAND-0011"
const ORIGIN = "http://127.0.0.1:3000"
const REFUNDED = { refunded_amount: 12_195, refunded_tax_amount: 2805, total_amount: 15_000 }
const NOT_REFUNDED = { refunded_amount: 0, refunded_tax_amount: 0, status: POLAR.ORDER_STATUS.PAID }

vi.mock(import("@tanstack/react-start/server-only"), () => ({}))

const upgradeOrder = (fields: Partial<models.Order> = {}): models.Order =>
  createPolarOrder({
    externalCustomerId: BUYER.id,
    overrides: {
      ...REFUNDED,
      created_at: "2026-10-02T10:00:00.000Z",
      currency: POLAR.PRICE.CURRENCY,
      status: POLAR.ORDER_STATUS.REFUNDED,
      ...fields,
    },
    productId: env.POLAR_PRODUCT_ID_COMPLETE,
  })

const holdLicense = async ({
  polarOrderId = ORIGINAL_ORDER,
  status = LICENSE.STATUS.ACTIVE,
  tier = LICENSE.TIER.CORE,
}: {
  polarOrderId?: Order["select"]["id"]
  status?: License["select"]["status"]
  tier?: License["select"]["tier"]
} = {}): Promise<void> => {
  await db.insert(license).values({ id: crypto.randomUUID(), polarCustomerId: "cus_1", polarOrderId, status, tier, userId: BUYER.id })
}

const send = ({ order, status = LICENSE.STATUS.REFUNDED }: { readonly order: models.Order; readonly status?: License["revokedStatus"] }) =>
  sendUpgradeRevocationEmail({
    order,
    recipient: BUYER,
    status,
    upgrade: { origin: { order: ORIGINAL_ORDER, tier: LICENSE.TIER.CORE }, tier: LICENSE.TIER.COMPLETE },
  })

const spaced = (text: string): string => text.replaceAll(/\s+/gu, " ")

const onlyEmail = () => {
  const [email, ...others] = getSentEmails(RECIPIENT)

  expect(others).toStrictEqual([])

  assert(email, `No email was sent to ${RECIPIENT}`)

  return { ...email, subject: spaced(email.subject), text: spaced(email.html) }
}

beforeEach(async () => {
  await db.delete(license)
  await db.delete(user)
  await db.insert(user).values({ email: RECIPIENT, id: BUYER.id, name: "Buyer" })
})

describe("the upgrade refund notice", () => {
  it("tells the buyer once what was refunded and that the licence is back on its earlier tier and machine limit, with every link", async () => {
    const order = upgradeOrder({
      invoice_number: INVOICE_NUMBER,
      metadata: { [ORDER.CHECKOUT.METADATA.LOCALE]: I18N.SUPPORTED_LOCALE.EN_US },
    })
    await holdLicense()

    await send({ order })
    await send({ order })

    const email = onlyEmail()

    expect(email).toMatchObject({
      idempotencyKey: `${LICENSE.EMAIL_PURPOSE.UPGRADE_REFUND_NOTICE}/${createHash("sha256").update(order.id).digest("hex")}`,
      subject: "Your SaaSy Land upgrade to Complete was refunded",
      to: [RECIPIENT],
    })
    expect(email.text).toContain("Your upgrade to Complete was refunded")
    expect(email.text).toContain(`We refunded $150.00 for order ${INVOICE_NUMBER} of Oct 2, 2026.`)
    expect(email.text).toContain(
      `Your licence is back on Core, with what Core includes: its key keeps working and activates up to ${LICENSE.ACTIVATION_LIMITS[LICENSE.TIER.CORE]} machines`,
    )

    for (const href of [ROUTES.APP.LICENSE, ROUTES.LICENCE, ROUTES.REFUNDS].map((path) => `${ORIGIN}${path}`)) {
      expect(email.html).toContain(`href="${href}"`)
    }

    expect(email.html).toContain(`href="mailto:${CONTACT_EMAIL}"`)
  })

  it("writes in the language of the upgrade's checkout and names the order by its Polar ID before it has an invoice", async () => {
    const order = upgradeOrder({
      currency: TESTING.POLAR_CURRENCY.EURO,
      metadata: { [ORDER.CHECKOUT.METADATA.LOCALE]: I18N.SUPPORTED_LOCALE.PL_PL },
    })
    await holdLicense()

    await send({ order })

    const email = onlyEmail()

    expect(email.subject).toBe("Zwróciliśmy pieniądze za przejście SaaSy Land na pakiet Komplet")
    expect(email.html).toContain('lang="pl-PL"')
    expect(email.text).toContain(order.id)
    expect(email.text).toContain(`aktywuje się na maksymalnie ${LICENSE.ACTIVATION_LIMITS[LICENSE.TIER.CORE]} urządzeniach`)
    expect(email.html).toContain(`href="${ORIGIN}/pl-PL${ROUTES.APP.LICENSE}"`)
  })

  it.each([
    { arrange: () => Promise.resolve(), when: "the account holds no licence" },
    { arrange: () => holdLicense({ status: LICENSE.STATUS.REFUNDED }), when: "the licence itself was refunded meanwhile" },
    { arrange: () => holdLicense({ polarOrderId: "another-order" }), when: "the licence comes from another order" },
    { arrange: () => holdLicense({ tier: LICENSE.TIER.AGENCY }), when: "the licence was upgraded again and kept its higher tier" },
  ] as const)("is not sent when $when", async ({ arrange }) => {
    await arrange()

    await send({ order: upgradeOrder() })

    expect(getSentEmails(RECIPIENT)).toStrictEqual([])
  })
})

describe("the upgrade revocation notice", () => {
  it("tells the buyer once that the upgrade is no longer active and the licence is back on its earlier tier and machine limit", async () => {
    const order = upgradeOrder({
      ...NOT_REFUNDED,
      invoice_number: INVOICE_NUMBER,
      metadata: { [ORDER.CHECKOUT.METADATA.LOCALE]: I18N.SUPPORTED_LOCALE.EN_US },
    })
    await holdLicense()

    await send({ order, status: LICENSE.STATUS.REVOKED })
    await send({ order, status: LICENSE.STATUS.REVOKED })

    const email = onlyEmail()

    expect(email).toMatchObject({
      idempotencyKey: `${LICENSE.EMAIL_PURPOSE.UPGRADE_REVOCATION_NOTICE}/${createHash("sha256").update(order.id).digest("hex")}`,
      subject: "Your SaaSy Land upgrade to Complete is no longer active",
      to: [RECIPIENT],
    })
    expect(email.text).toContain(`The upgrade from order ${INVOICE_NUMBER} of Oct 2, 2026 has been revoked.`)
    expect(email.text).toContain(
      `Your licence is back on Core, with what Core includes: its key keeps working and activates up to ${LICENSE.ACTIVATION_LIMITS[LICENSE.TIER.CORE]} machines`,
    )
    expect(email.html).toContain(`href="${ORIGIN}${ROUTES.LICENCE}"`)
  })

  it("is not sent for an upgrade order Polar refunded, whose refund notice speaks for it", async () => {
    await holdLicense()

    await send({ order: upgradeOrder(), status: LICENSE.STATUS.REVOKED })

    expect(getSentEmails(RECIPIENT)).toStrictEqual([])
  })
})
