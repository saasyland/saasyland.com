import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"
import { getRequest } from "@tanstack/react-start/server"
import { eq } from "drizzle-orm"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { signedPolarWebhook } from "~/src/platform/testing/lib/polar"
import { executeMutation, executeQuery } from "~/src/platform/testing/lib/query"
import { TEST_APP_URL } from "~/src/platform/testing/lib/test-request"
import {
  activatePolarLicenseKey,
  createPolarOrder,
  grantPolarLicenseKey,
  payPolarCheckout,
  polarLicenseKeyOf,
  refundPolarOrder,
  revokePolarLicenseKey,
} from "~/src/platform/testing/mocks/polar"
import { polarCheckouts } from "~/src/platform/testing/mocks/polar-checkouts"
import { getSentEmails } from "~/src/platform/testing/mocks/resend"

import { AFFONSO } from "~/src/integrations/affonso/affonso.constants"
import {
  browserHeaders,
  createTestAccount,
  signInUnconfirmed,
  signUpAndVerify,
  verifyEmail,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polarCheckoutOrigin } from "~/src/integrations/polar/polar.boot"
import { POLAR_CHECKOUT_DEFAULT_LANGUAGE } from "~/src/integrations/polar/polar.constants"
import { matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { HTTP_STATUS, IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { READ_OUTCOME } from "~/src/modules/_core/constants/outcome"
import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { toMinorUnits } from "~/src/modules/_core/utils/currency"
import { RETURN_PATH, actAs, startCheckout } from "~/src/modules/license/__test__/fixtures/checkout"
import { listPrice, regionalPrice } from "~/src/modules/license/__test__/fixtures/polar-product"
import { CONSENT, buyLicense, currentLicense, deliver, paidOrder, postWebhook } from "~/src/modules/license/__test__/fixtures/webhooks"
import {
  LICENSE_ACTIVATION_LIMITS,
  LICENSE_CHECKOUT_FIELD,
  LICENSE_EMAIL_PURPOSE,
  LICENSE_STATUS,
  LICENSE_TIER,
  LICENSE_WEBHOOK_EVENTS,
} from "~/src/modules/license/license.constants"
import { PPP_COOKIE, PPP_DECLINED } from "~/src/modules/license/license.pricing"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.utils"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"
import { deactivateLicenseMutation } from "~/src/modules/license/use-cases/deactivate-license"
import { licenseActivationsQuery } from "~/src/modules/license/use-cases/get-current-license-activations"
import { startCheckoutMutation } from "~/src/modules/license/use-cases/start-checkout"
import { ORDER_CHECKOUT_METADATA } from "~/src/modules/order/order.constants"
import { user } from "~/src/modules/user/user.schema"

import { CLI_INIT_COMMAND } from "~/src/data/cli"

import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const STALE_SIGNATURE_MS = 600_000

afterEach(() => {
  vi.restoreAllMocks()
})

describe("checkout", () => {
  it("opens a Polar checkout for the chosen tier at full price, tied to the account, that returns to the app in the buyer's language", async () => {
    const buyer = await signUpAndVerify()

    const checkout = await startCheckout({ buyer, locale: "pl-PL", tier: LICENSE_TIER.COMPLETE })

    expect(checkout).toMatchObject({
      allow_discount_codes: true,
      custom_field_data: {},
      discount_id: null,
      embed_origin: TEST_APP_URL,
      external_customer_id: buyer.userId,
      locale: "pl",
      metadata: { [ORDER_CHECKOUT_METADATA.LOCALE]: "pl-PL" },
      net_amount: listPrice(LICENSE_TIER.COMPLETE),
      product_id: POLAR_PRODUCT_IDS[LICENSE_TIER.COMPLETE],
      return_url: `${TEST_APP_URL}${RETURN_PATH}`,
      success_url: `${TEST_APP_URL}/pl-PL${ROUTES.APP.INDEX}?checkoutId=${checkout.id}&tier=${LICENSE_TIER.COMPLETE}`,
    })
  })

  it("lets Polar's checkout open over the page that started it and report back only to that page's origin", async () => {
    const buyer = await signUpAndVerify()

    const checkout = await startCheckout({ buyer, tier: LICENSE_TIER.CORE })

    expect(checkout.embed_origin).toBe(new URL(TEST_APP_URL).origin)
    expect(new URL(checkout.url).origin).toBe(polarCheckoutOrigin(env.POLAR_SERVER))
  })

  it.each(["http://attacker.example", "http://localhost:3030"])(
    "refuses a checkout requested through %s, a host this build does not serve, without asking Polar",
    async (origin) => {
      const buyer = await signUpAndVerify()
      const headers = new Headers(buyer.headers)
      vi.mocked(getRequest).mockReturnValue(new Request(`${origin}/_serverFn/license`, { headers, method: "POST" }))

      await expect(
        executeMutation({
          options: startCheckoutMutation,
          variables: { locale: "en-US", returnPath: RETURN_PATH, tier: LICENSE_TIER.CORE },
        }),
      ).rejects.toThrow(ERROR_CODES.FORBIDDEN)
      expect(polarCheckouts().filter(({ external_customer_id: customer }) => customer === buyer.userId)).toStrictEqual([])
    },
  )

  it("comes back from Polar with the page the buyer started from, such as the lesson they want to watch", async () => {
    const buyer = await signUpAndVerify()

    const checkout = await startCheckout({ buyer, redirect: "/courses/the-walkthrough/billing", tier: LICENSE_TIER.COMPLETE })

    expect(checkout.success_url).toBe(
      `${TEST_APP_URL}${ROUTES.APP.INDEX}?checkoutId=${checkout.id}&redirect=%2Fcourses%2Fthe-walkthrough%2Fbilling&tier=${LICENSE_TIER.COMPLETE}`,
    )
  })

  it("lets a buyer who has not confirmed their email yet pay straight away", async () => {
    const buyer = await signInUnconfirmed()

    const checkout = await startCheckout({ buyer, tier: LICENSE_TIER.CORE })

    expect(checkout).toMatchObject({ customer_email: buyer.account.email, external_customer_id: buyer.userId })
  })

  it.each([
    ["de-DE", "de"],
    ["ja-JP", "ja"],
    ["pt-BR", "pt"],
    ["uk-UA", POLAR_CHECKOUT_DEFAULT_LANGUAGE],
  ] as const)("opens the checkout of a %s buyer in Polar's %s", async (locale, language) => {
    const buyer = await signUpAndVerify()

    const checkout = await startCheckout({ buyer, locale, tier: LICENSE_TIER.CORE })

    expect(checkout.locale).toBe(language)
  })

  it("leaves the consent box for the buyer to tick on Polar's page, which takes no payment without it", async () => {
    const buyer = await signUpAndVerify()
    const checkout = await startCheckout({ buyer, tier: LICENSE_TIER.CORE })

    expect(checkout.custom_field_data).toStrictEqual({})
    expect(() => payPolarCheckout({ checkoutId: checkout.id })).toThrow(LICENSE_CHECKOUT_FIELD.WITHDRAWAL_CONSENT)
    expect(() =>
      payPolarCheckout({ checkoutId: checkout.id, customFieldData: { [LICENSE_CHECKOUT_FIELD.WITHDRAWAL_CONSENT]: false } }),
    ).toThrow(LICENSE_CHECKOUT_FIELD.WITHDRAWAL_CONSENT)
    expect(payPolarCheckout({ checkoutId: checkout.id, customFieldData: CONSENT }).custom_field_data).toStrictEqual(CONSENT)
  })

  it("fills in the signed-in buyer's email and name and passes the buyer's address, so the checkout form asks for neither", async () => {
    const buyer = await signUpAndVerify({ ...createTestAccount(), name: "Ada Lovelace" })

    const checkout = await startCheckout({ buyer, tier: LICENSE_TIER.CORE })

    expect(checkout).toMatchObject({
      customer_email: buyer.account.email,
      customer_ip_address: buyer.headers.get(IP_ADDRESS_HEADER),
      customer_name: buyer.account.name,
      external_customer_id: buyer.userId,
    })
  })
})

describe("checkout prices, referrals and refusals", () => {
  it.each(["PT", "PL", "IN", "UA"])(
    "charges a buyer from %s the regional price the pricing cards show, in whole dollars",
    async (country) => {
      const buyer = await signUpAndVerify()

      const checkout = await startCheckout({ buyer, country, tier: LICENSE_TIER.AGENCY })

      expect(checkout).toMatchObject({ discount_id: null, net_amount: regionalPrice({ country, tier: LICENSE_TIER.AGENCY }) })
      expect(checkout.net_amount % toMinorUnits({ amount: 1, currency: DEFAULT_CURRENCY_CODE })).toBe(0)
    },
  )

  it("charges the full price when the buyer turned regional pricing off", async () => {
    const buyer = await signUpAndVerify()

    const checkout = await startCheckout({ buyer, cookie: `${PPP_COOKIE}=${PPP_DECLINED}`, country: "PL", tier: LICENSE_TIER.CORE })

    expect(checkout).toMatchObject({ allow_discount_codes: true, discount_id: null, net_amount: listPrice(LICENSE_TIER.CORE) })
  })

  it("passes the affiliate referral to Polar, which keeps it on the paid order", async () => {
    const buyer = await signUpAndVerify()
    const referral = "cmh7q6ayf0001jz08referral"

    const checkout = await startCheckout({ buyer, cookie: `${AFFONSO.REFERRAL_COOKIE}=${referral}`, tier: LICENSE_TIER.CORE })

    const metadata = { [AFFONSO.METADATA_KEY]: referral, [ORDER_CHECKOUT_METADATA.LOCALE]: "en-US" }

    expect(checkout.metadata).toStrictEqual(metadata)
    expect(payPolarCheckout({ checkoutId: checkout.id, customFieldData: CONSENT }).metadata).toStrictEqual(metadata)
  })

  it("sends Polar no referral when the buyer carries no affiliate cookie, and the paid order has none either", async () => {
    const buyer = await signUpAndVerify()

    const checkout = await startCheckout({ buyer, tier: LICENSE_TIER.CORE })

    const metadata = { [ORDER_CHECKOUT_METADATA.LOCALE]: "en-US" }

    expect(checkout.metadata).toStrictEqual(metadata)
    expect(payPolarCheckout({ checkoutId: checkout.id, customFieldData: CONSENT }).metadata).toStrictEqual(metadata)
  })

  it("refuses a second checkout for the tier the account already holds, without asking Polar", async () => {
    const { buyer } = await buyLicense()
    const checkoutsBefore = polarCheckouts().length

    actAs({ buyer })

    await expect(
      executeMutation({ options: startCheckoutMutation, variables: { locale: "en-US", returnPath: RETURN_PATH, tier: LICENSE_TIER.CORE } }),
    ).rejects.toThrow(ERROR_CODES.LICENSE_ACTIVE)

    expect(polarCheckouts()).toHaveLength(checkoutsBefore)
  })

  it("lets an account whose licence was refunded buy again", async () => {
    const { buyer, order } = await buyLicense()
    await deliver({ data: refundPolarOrder({ amount: order.net_amount, orderId: order.id }), type: LICENSE_WEBHOOK_EVENTS.onOrderRefunded })

    const checkout = await startCheckout({ buyer, tier: LICENSE_TIER.COMPLETE })

    expect(checkout.product_id).toBe(POLAR_PRODUCT_IDS[LICENSE_TIER.COMPLETE])
  })

  it("refuses a tier this app does not sell and a language it does not speak", () => {
    expect(licenseZodSchemas.startCheckout.safeParse({ locale: "en-US", returnPath: RETURN_PATH, tier: "enterprise" }).success).toBe(false)
    expect(licenseZodSchemas.startCheckout.safeParse({ locale: "xx-XX", returnPath: RETURN_PATH, tier: LICENSE_TIER.CORE }).success).toBe(
      false,
    )
  })

  it.each(["https://evil.example/app", "//evil.example/app", String.raw`/\evil.example`, "app/license"])(
    "refuses a back button that leaves the site, %s",
    (returnPath) => {
      expect(licenseZodSchemas.startCheckout.safeParse({ locale: "en-US", returnPath, tier: LICENSE_TIER.CORE }).success).toBe(false)
    },
  )

  it("refuses a visitor who is not signed in", async () => {
    vi.mocked(getRequest).mockReturnValue(new Request(`${TEST_APP_URL}/_serverFn/license`, { headers: browserHeaders(), method: "POST" }))

    await expect(
      executeMutation({ options: startCheckoutMutation, variables: { locale: "en-US", returnPath: RETURN_PATH, tier: LICENSE_TIER.CORE } }),
    ).rejects.toThrow(ERROR_CODES.UNAUTHORIZED)
    expect(polarCheckouts()).toStrictEqual([])
  })
})

describe("Polar webhooks", () => {
  it("records the purchase on order.paid and attaches the key on benefit_grant.created", async () => {
    const buyer = await signUpAndVerify()
    const order = await paidOrder({ buyer, tier: LICENSE_TIER.COMPLETE })

    await expect(deliver({ data: order, type: LICENSE_WEBHOOK_EVENTS.onOrderPaid })).resolves.toBe(HTTP_STATUS.OK)
    await expect(currentLicense(buyer)).resolves.toMatchObject({
      key: null,
      polarOrderId: order.id,
      status: LICENSE_STATUS.ACTIVE,
      tier: LICENSE_TIER.COMPLETE,
    })

    const grant = grantPolarLicenseKey({ order })

    await expect(deliver({ data: grant, type: LICENSE_WEBHOOK_EVENTS.onBenefitGrantCreated })).resolves.toBe(HTTP_STATUS.OK)

    const licenseKey = polarLicenseKeyOf(grant)

    await expect(currentLicense(buyer)).resolves.toMatchObject({
      key: licenseKey.key,
      polarLicenseKeyId: licenseKey.id,
      status: LICENSE_STATUS.ACTIVE,
    })
  })

  it("confirms the purchase by email in the checkout's language, with the consent the buyer gave before paying", async () => {
    const buyer = await signUpAndVerify()
    const checkout = await startCheckout({ buyer, locale: "pl-PL", tier: LICENSE_TIER.COMPLETE })
    const order = payPolarCheckout({ checkoutId: checkout.id, customFieldData: CONSENT })

    await expect(deliver({ data: order, type: LICENSE_WEBHOOK_EVENTS.onOrderPaid })).resolves.toBe(HTTP_STATUS.OK)

    const confirmations = getSentEmails(buyer.account.email).filter(
      ({ idempotencyKey }) => idempotencyKey?.startsWith(`${LICENSE_EMAIL_PURPOSE.PURCHASE_CONFIRMATION}/`) === true,
    )

    expect(confirmations.map(({ subject }) => matchedText(subject))).toStrictEqual(["Twoja licencja SaaSy Land na pakiet Komplet"])
    expect(confirmations[0]?.html).toContain('lang="pl-PL"')
    expect(confirmations[0]?.html).toContain("prawo odstąpienia od umowy nie dotyczy tego zamówienia")
    expect(confirmations[0]?.html).toContain(CLI_INIT_COMMAND)
    expect(confirmations[0]?.html).toContain(`${TEST_APP_URL}/pl-PL${ROUTES.COURSES}`)
    await expect(currentLicense(buyer)).resolves.toMatchObject({ withdrawalConsentAt: new Date(order.created_at) })
  })

  it("keeps the licence through a partial refund and marks it refunded once the order is refunded in full", async () => {
    const { buyer, grant, order } = await buyLicense()
    const half = Math.floor(order.net_amount / 2)

    await deliver({ data: refundPolarOrder({ amount: half, orderId: order.id }), type: LICENSE_WEBHOOK_EVENTS.onOrderRefunded })

    await expect(currentLicense(buyer)).resolves.toMatchObject({ status: LICENSE_STATUS.ACTIVE })

    await deliver({
      data: refundPolarOrder({ amount: order.net_amount - half, orderId: order.id }),
      type: LICENSE_WEBHOOK_EVENTS.onOrderRefunded,
    })

    await expect(currentLicense(buyer)).resolves.toMatchObject({ status: LICENSE_STATUS.REFUNDED })

    await expect(deliver({ data: revokePolarLicenseKey(grant), type: LICENSE_WEBHOOK_EVENTS.onBenefitGrantRevoked })).resolves.toBe(
      HTTP_STATUS.OK,
    )
    await expect(deliver({ data: order, type: LICENSE_WEBHOOK_EVENTS.onOrderPaid })).resolves.toBe(HTTP_STATUS.OK)
    await expect(currentLicense(buyer)).resolves.toMatchObject({ polarOrderId: order.id, status: LICENSE_STATUS.REFUNDED })
  })

  it("marks the licence refunded when Polar revokes the key's benefit before the refund arrives", async () => {
    const { buyer, grant, order } = await buyLicense()

    await deliver({ data: revokePolarLicenseKey(grant), type: LICENSE_WEBHOOK_EVENTS.onBenefitGrantRevoked })

    await expect(currentLicense(buyer)).resolves.toMatchObject({ status: LICENSE_STATUS.REVOKED })

    await deliver({ data: refundPolarOrder({ amount: order.net_amount, orderId: order.id }), type: LICENSE_WEBHOOK_EVENTS.onOrderRefunded })

    await expect(currentLicense(buyer)).resolves.toMatchObject({ status: LICENSE_STATUS.REFUNDED })
  })

  it("ignores refunds of other products and revocations of other benefits", async () => {
    const { buyer, grant, order } = await buyLicense()
    const otherProduct = createPolarOrder({
      externalCustomerId: buyer.userId,
      overrides: { product_id: crypto.randomUUID() },
      productId: POLAR_PRODUCT_IDS[LICENSE_TIER.CORE],
    })

    await deliver({
      data: refundPolarOrder({ amount: otherProduct.net_amount, orderId: otherProduct.id }),
      type: LICENSE_WEBHOOK_EVENTS.onOrderRefunded,
    })
    await deliver({ data: { ...revokePolarLicenseKey(grant), properties: {} }, type: LICENSE_WEBHOOK_EVENTS.onBenefitGrantRevoked })

    await expect(currentLicense(buyer)).resolves.toMatchObject({ polarOrderId: order.id, status: LICENSE_STATUS.ACTIVE })
  })

  it("keeps a later purchase active when the earlier order is refunded", async () => {
    const buyer = await signUpAndVerify()
    const original = createPolarOrder({
      externalCustomerId: buyer.userId,
      overrides: { created_at: "2026-11-01T10:00:00.000Z" },
      productId: POLAR_PRODUCT_IDS[LICENSE_TIER.CORE],
    })
    const upgrade = createPolarOrder({
      externalCustomerId: buyer.userId,
      overrides: { created_at: "2026-11-02T10:00:00.000Z" },
      productId: POLAR_PRODUCT_IDS[LICENSE_TIER.COMPLETE],
    })
    await deliver({ data: original, type: LICENSE_WEBHOOK_EVENTS.onOrderPaid })
    await deliver({ data: upgrade, type: LICENSE_WEBHOOK_EVENTS.onOrderPaid })

    await deliver({
      data: refundPolarOrder({ amount: original.net_amount, orderId: original.id }),
      type: LICENSE_WEBHOOK_EVENTS.onOrderRefunded,
    })

    await expect(currentLicense(buyer)).resolves.toMatchObject({
      polarOrderId: upgrade.id,
      status: LICENSE_STATUS.ACTIVE,
      tier: LICENSE_TIER.COMPLETE,
    })
  })

  it("revokes the licence when Polar revokes the key's benefit", async () => {
    const { buyer, grant } = await buyLicense()

    await deliver({ data: revokePolarLicenseKey(grant), type: LICENSE_WEBHOOK_EVENTS.onBenefitGrantRevoked })

    await expect(currentLicense(buyer)).resolves.toMatchObject({ status: LICENSE_STATUS.REVOKED })
  })
})

describe("a buyer who has not confirmed their email", () => {
  it("pays and holds an active licence, sees its key only after confirming the address, and never in between", async () => {
    const buyer = await signInUnconfirmed()
    const order = await paidOrder({ buyer, tier: LICENSE_TIER.CORE })
    await deliver({ data: order, type: LICENSE_WEBHOOK_EVENTS.onOrderPaid })
    const grant = grantPolarLicenseKey({ order })
    await deliver({ data: grant, type: LICENSE_WEBHOOK_EVENTS.onBenefitGrantCreated })

    await expect(currentLicense(buyer)).resolves.toMatchObject({
      key: undefined,
      polarLicenseKeyId: polarLicenseKeyOf(grant).id,
      status: LICENSE_STATUS.ACTIVE,
    })

    await verifyEmail({ recipient: buyer.account.email })

    await expect(currentLicense(buyer)).resolves.toMatchObject({ key: polarLicenseKeyOf(grant).key })
  })
})

describe("Polar webhook delivery order", () => {
  it("asks Polar to retry a key granted before its order, and attaches it on the retry", async () => {
    const buyer = await signUpAndVerify()
    const order = await paidOrder({ buyer, tier: LICENSE_TIER.CORE })
    const grant = grantPolarLicenseKey({ order })
    vi.spyOn(console, "error").mockReturnValue()

    await expect(deliver({ data: grant, type: LICENSE_WEBHOOK_EVENTS.onBenefitGrantCreated })).resolves.toBe(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
    )
    await expect(currentLicense(buyer)).resolves.toBeUndefined()

    await deliver({ data: order, type: LICENSE_WEBHOOK_EVENTS.onOrderPaid })

    await expect(deliver({ data: grant, type: LICENSE_WEBHOOK_EVENTS.onBenefitGrantCreated })).resolves.toBe(HTTP_STATUS.OK)
    await expect(currentLicense(buyer)).resolves.toMatchObject({ key: polarLicenseKeyOf(grant).key })
  })

  it("never activates a purchase whose refund arrived before its payment", async () => {
    const buyer = await signUpAndVerify()
    const order = await paidOrder({ buyer, tier: LICENSE_TIER.CORE })
    const grant = grantPolarLicenseKey({ order })

    await deliver({ data: refundPolarOrder({ amount: order.net_amount, orderId: order.id }), type: LICENSE_WEBHOOK_EVENTS.onOrderRefunded })
    await deliver({ data: order, type: LICENSE_WEBHOOK_EVENTS.onOrderPaid })

    await expect(deliver({ data: grant, type: LICENSE_WEBHOOK_EVENTS.onBenefitGrantCreated })).resolves.toBe(HTTP_STATUS.OK)
    await expect(currentLicense(buyer)).resolves.toBeUndefined()
  })

  it("keeps one licence and one key when Polar delivers the same events twice", async () => {
    const { buyer, grant, order } = await buyLicense()
    const recorded = await currentLicense(buyer)

    await expect(deliver({ data: order, type: LICENSE_WEBHOOK_EVENTS.onOrderPaid })).resolves.toBe(HTTP_STATUS.OK)
    await expect(deliver({ data: grant, type: LICENSE_WEBHOOK_EVENTS.onBenefitGrantCreated })).resolves.toBe(HTTP_STATUS.OK)

    const redelivered = await currentLicense(buyer)

    expect(redelivered).toStrictEqual({ ...recorded, updatedAt: redelivered?.updatedAt })
  })

  it("keeps a newer purchase when an older paid order arrives late", async () => {
    const buyer = await signUpAndVerify()
    const older = createPolarOrder({
      externalCustomerId: buyer.userId,
      overrides: { created_at: "2026-11-01T10:00:00.000Z" },
      productId: POLAR_PRODUCT_IDS[LICENSE_TIER.CORE],
    })
    const newer = createPolarOrder({
      externalCustomerId: buyer.userId,
      overrides: { created_at: "2026-11-02T10:00:00.000Z" },
      productId: POLAR_PRODUCT_IDS[LICENSE_TIER.AGENCY],
    })

    await deliver({ data: newer, type: LICENSE_WEBHOOK_EVENTS.onOrderPaid })
    await deliver({ data: older, type: LICENSE_WEBHOOK_EVENTS.onOrderPaid })

    await expect(currentLicense(buyer)).resolves.toMatchObject({ polarOrderId: newer.id, tier: LICENSE_TIER.AGENCY })
  })

  it("acknowledges every event for an account deleted after its purchase, and logs and reports a new paid order", async () => {
    const { buyer, grant, order } = await buyLicense()
    const later = createPolarOrder({ externalCustomerId: buyer.userId, productId: POLAR_PRODUCT_IDS[LICENSE_TIER.AGENCY] })
    await db.delete(user).where(eq(user.id, buyer.userId))
    const consoleError = vi.spyOn(console, "error").mockReturnValue()

    const statuses = [
      await deliver({
        data: refundPolarOrder({ amount: order.net_amount, orderId: order.id }),
        type: LICENSE_WEBHOOK_EVENTS.onOrderRefunded,
      }),
      await deliver({ data: revokePolarLicenseKey(grant), type: LICENSE_WEBHOOK_EVENTS.onBenefitGrantRevoked }),
      await deliver({ data: later, type: LICENSE_WEBHOOK_EVENTS.onOrderPaid }),
    ]

    expect(statuses).toStrictEqual([HTTP_STATUS.OK, HTTP_STATUS.OK, HTTP_STATUS.OK])
    expect(consoleError).toHaveBeenCalledWith({ event: LOG_EVENT.LICENSE.ORDER_WITHOUT_ACCOUNT, orderId: later.id })
    expect(getSentEmails(CONTACT_EMAIL).map(({ subject }) => subject)).toStrictEqual(["Paid Agency order without a licence"])
  })
})

describe("Polar webhook signatures", () => {
  it.each([
    ["signed with another secret", { secret: "whsec_another" }],
    ["signed too long ago", { sentAt: new Date(Date.now() - STALE_SIGNATURE_MS) }],
  ])("rejects an order.paid %s with 403 and records nothing", async (_case, signing) => {
    const buyer = await signUpAndVerify()
    const order = await paidOrder({ buyer, tier: LICENSE_TIER.CORE })
    vi.spyOn(console, "error").mockReturnValue()

    await expect(deliver({ data: order, signing, type: LICENSE_WEBHOOK_EVENTS.onOrderPaid })).resolves.toBe(HTTP_STATUS.FORBIDDEN)
    await expect(currentLicense(buyer)).resolves.toBeUndefined()
  })

  it("rejects a signed order.paid whose body was changed after signing", async () => {
    const buyer = await signUpAndVerify()
    const order = await paidOrder({ buyer, tier: LICENSE_TIER.CORE })
    const { body, headers } = signedPolarWebhook({
      data: order,
      secret: env.POLAR_WEBHOOK_SECRET,
      type: LICENSE_WEBHOOK_EVENTS.onOrderPaid,
    })
    const tampered = body.replace(POLAR_PRODUCT_IDS[LICENSE_TIER.CORE], POLAR_PRODUCT_IDS[LICENSE_TIER.AGENCY])
    vi.spyOn(console, "error").mockReturnValue()

    await expect(postWebhook({ body: tampered, headers })).resolves.toBe(HTTP_STATUS.FORBIDDEN)
    await expect(currentLicense(buyer)).resolves.toBeUndefined()
  })

  it("rejects an unsigned delivery", async () => {
    const buyer = await signUpAndVerify()
    const order = await paidOrder({ buyer, tier: LICENSE_TIER.CORE })
    vi.spyOn(console, "error").mockReturnValue()

    const unsigned = JSON.stringify({ data: order, type: LICENSE_WEBHOOK_EVENTS.onOrderPaid })

    await expect(postWebhook({ body: unsigned, headers: { "content-type": "application/json" } })).resolves.toBe(HTTP_STATUS.FORBIDDEN)
    await expect(currentLicense(buyer)).resolves.toBeUndefined()
  })
})

const machinesOf = (grant: models.BenefitGrantLicenseKeysWebhook) =>
  licenseActivationsQuery({ polarLicenseKeyId: polarLicenseKeyOf(grant).id, tier: LICENSE_TIER.CORE })

describe("licence activations", () => {
  it("shows nothing to manage before Polar has granted the key, whatever key a stale page asks about", async () => {
    const buyer = await signUpAndVerify()
    await deliver({ data: await paidOrder({ buyer, tier: LICENSE_TIER.CORE }), type: LICENSE_WEBHOOK_EVENTS.onOrderPaid })
    actAs({ buyer })

    const staleKey = { polarLicenseKeyId: crypto.randomUUID(), tier: LICENSE_TIER.CORE }

    await expect(executeQuery(licenseActivationsQuery(staleKey))).resolves.toStrictEqual({
      activations: [],
      limitActivations: 0,
      outcome: READ_OUTCOME.READY,
    })
  })

  it("lists the machines activated with the buyer's key and the key's limit", async () => {
    const { buyer, grant } = await buyLicense()
    const laptop = activatePolarLicenseKey({ grant, label: "Laptop" })
    const server = activatePolarLicenseKey({ grant, label: "CI server" })
    actAs({ buyer })

    await expect(executeQuery(machinesOf(grant))).resolves.toStrictEqual({
      activations: [laptop, server],
      limitActivations: LICENSE_ACTIVATION_LIMITS[LICENSE_TIER.CORE],
      outcome: READ_OUTCOME.READY,
    })
  })

  it("deactivates one machine with the buyer's own key and frees its slot", async () => {
    const { buyer, grant } = await buyLicense()
    const laptop = activatePolarLicenseKey({ grant, label: "Laptop" })
    const server = activatePolarLicenseKey({ grant, label: "CI server" })
    actAs({ buyer })

    await expect(executeMutation({ options: deactivateLicenseMutation, variables: { activationId: laptop.id } })).resolves.toStrictEqual({
      deactivated: true,
    })

    expect(polarLicenseKeyOf(grant).activations).toStrictEqual([server])
    await expect(executeQuery(machinesOf(grant))).resolves.toMatchObject({ activations: [server] })
  })

  it("answers NOT_FOUND for a machine activated with another buyer's key and leaves it activated", async () => {
    const owner = await buyLicense()
    const other = await buyLicense()
    const ownerMachine = activatePolarLicenseKey({ grant: owner.grant, label: "Laptop" })
    actAs({ buyer: other.buyer })

    await expect(executeMutation({ options: deactivateLicenseMutation, variables: { activationId: ownerMachine.id } })).rejects.toThrow(
      ERROR_CODES.NOT_FOUND,
    )

    expect(polarLicenseKeyOf(owner.grant).activations).toStrictEqual([ownerMachine])
  })
})
