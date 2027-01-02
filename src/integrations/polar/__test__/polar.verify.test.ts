import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { appHostsForMode } from "~/src/integrations/cloudflare-workers/workers.hosts"
import {
  ACCESS_TOKEN,
  LOCALIZATION_OFF,
  NOW,
  ORGANIZATION_ID,
  ORGANIZATION_PATH,
  PREVIEW_WEBHOOK,
  PRODUCTION_WEBHOOK,
  SERVER_HOSTS,
  TAX_NOT_LOCATION_BASED,
  attached,
  consentField,
  customBenefit,
  customPrice,
  embedRefused,
  expectPreviewProblems,
  fetchMock,
  fixedPrice,
  licenseKeys,
  mismatch,
  organization,
  product,
  requestedUrls,
  serve,
  textField,
  valuesFor,
  verify,
  webhookEndpoint,
  withCheckoutFields,
  withProduct,
} from "~/src/integrations/polar/__test__/fixtures/polar-organisation"
import { POLAR_SERVER, POLAR_WEBHOOK_EVENT } from "~/src/integrations/polar/polar.boot"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { HTTP } from "~/src/modules/_core/constants/http"
import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import { TESTING } from "~/src/modules/_core/constants/testing"
import type { Testing } from "~/src/modules/_core/types/testing"
import { LICENSE } from "~/src/modules/license/license.constants"
import { WITHDRAWAL } from "~/src/modules/withdrawal/withdrawal.constants"

import { APP_DOMAIN, APP_PREVIEW_DOMAIN } from "~/src/presentation/branding"

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal("fetch", fetchMock)
  vi.spyOn(Date, "now").mockReturnValue(NOW)
})

describe("verifyPolar on an organisation that matches the code", () => {
  it("reads the preview sandbox organisation with the token and organisation from .env.preview, only with GET", async () => {
    serve()

    await expect(verify({ environment: ENVIRONMENT.NAME.PREVIEW })).resolves.toBe(
      `Polar sandbox matches the code for preview: checkout localization, tax behaviour and the hosts that embed the checkout; 3 products with their prices, licence keys and consent field; the regional discounts; the webhook at ${PREVIEW_WEBHOOK}.`,
    )
    expect(new Set(requestedUrls().map(({ host, pathname }) => `${host}${pathname}`))).toStrictEqual(
      new Set([
        "sandbox-api.polar.sh/v1/discounts/",
        "sandbox-api.polar.sh/v1/products/",
        "sandbox-api.polar.sh/v1/webhooks/endpoints",
        `sandbox-api.polar.sh${ORGANIZATION_PATH}`,
      ]),
    )

    const listings = requestedUrls().filter(({ pathname }) => pathname !== ORGANIZATION_PATH)

    expect(new Set(listings.map(({ searchParams }) => searchParams.get("organization_id")))).toStrictEqual(new Set([ORGANIZATION_ID]))
    expect(new Set(listings.map(({ searchParams }) => searchParams.get("limit")))).toStrictEqual(new Set(["100"]))
    expect(new Set(fetchMock.mock.calls.map(([, { method }]) => method))).toStrictEqual(new Set([HTTP.METHOD.GET]))
    expect(new Set(fetchMock.mock.calls.map(([, { headers }]) => new Headers(headers).get("Authorization")))).toStrictEqual(
      new Set([`Bearer ${ACCESS_TOKEN}`]),
    )
  })

  it("reads every page Polar answers with", async () => {
    serve()

    await verify({ environment: ENVIRONMENT.NAME.PREVIEW })

    const productPages = requestedUrls().filter(({ pathname }) => pathname === "/v1/products/")

    expect(productPages.map(({ searchParams }) => searchParams.get("page"))).toStrictEqual(["1", "2"])
  })

  it("reads production from api.polar.sh and expects the production webhook", async () => {
    serve({ organisation: { endpoints: [webhookEndpoint({ url: PRODUCTION_WEBHOOK })] } })

    await expect(verify({ environment: ENVIRONMENT.NAME.PRODUCTION })).resolves.toBe(
      `Polar production matches the code for production: checkout localization, tax behaviour and the hosts that embed the checkout; 3 products with their prices, licence keys and consent field; the regional discounts; the webhook at ${PRODUCTION_WEBHOOK}.`,
    )
    expect(new Set(requestedUrls().map(({ host }) => host))).toStrictEqual(new Set([SERVER_HOSTS[POLAR_SERVER.PRODUCTION]]))
  })

  it("expects no webhook for development, which shares the sandbox organisation and its preview webhook", async () => {
    serve()

    await expect(verify({ environment: ENVIRONMENT.NAME.DEVELOPMENT })).resolves.toBe(
      "Polar sandbox matches the code for development: checkout localization, tax behaviour and the hosts that embed the checkout; 3 products with their prices, licence keys and consent field; the regional discounts.",
    )
    expect(new Set(requestedUrls().map(({ host }) => host))).toStrictEqual(new Set([SERVER_HOSTS[POLAR_SERVER.SANDBOX]]))
  })

  it("accepts other benefits next to the licence key, other checkout fields and archived prices", async () => {
    serve({
      organisation: {
        products: LICENSE.TIERS.map((tier) =>
          product({
            fields: {
              attached_custom_fields: [attached({ field: textField("company"), required: false }), attached({ field: consentField() })],
              benefits: [customBenefit(tier), licenseKeys({ tier })],
              prices: [fixedPrice({ fields: { id: `old-${tier}`, is_archived: true, price_amount: 1 }, tier }), fixedPrice({ tier })],
            },
            tier,
          }),
        ),
      },
    })

    await expect(verify({ environment: ENVIRONMENT.NAME.PREVIEW })).resolves.toContain("matches the code")
  })
})

describe("verifyPolar before it asks Polar", () => {
  it("names every Polar key missing or empty in the environment file", async () => {
    const values = {
      ...valuesFor(ENVIRONMENT.NAME.PREVIEW),
      POLAR_ACCESS_TOKEN: " ",
      POLAR_PRODUCT_ID_CORE: "",
      POLAR_WEBHOOK_SECRET: undefined,
    }

    await expect(verify({ environment: ENVIRONMENT.NAME.PREVIEW, values })).rejects.toThrow(
      new Error("Set POLAR_ACCESS_TOKEN, POLAR_PRODUCT_ID_CORE, POLAR_WEBHOOK_SECRET in .env.preview."),
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    [ENVIRONMENT.NAME.DEVELOPMENT, POLAR_SERVER.PRODUCTION, POLAR_SERVER.SANDBOX],
    [ENVIRONMENT.NAME.PREVIEW, POLAR_SERVER.PRODUCTION, POLAR_SERVER.SANDBOX],
    [ENVIRONMENT.NAME.PRODUCTION, POLAR_SERVER.SANDBOX, POLAR_SERVER.PRODUCTION],
  ] as const)("refuses %s on the Polar %s server", async (environment, server, expected) => {
    await expect(verify({ environment, values: { ...valuesFor(environment), POLAR_SERVER: server } })).rejects.toThrow(
      new Error(`Set POLAR_SERVER=${expected} in .env.${environment}: this environment must use the Polar ${expected} server.`),
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

const refuseToken = (): Promise<Response> =>
  Promise.resolve(Response.json({ error: "invalid_token" }, { status: HTTP.STATUS.UNAUTHORIZED }))

describe("verifyPolar when Polar refuses the token", () => {
  it("says once that the server rejects the token, as with a production token against the sandbox", async () => {
    fetchMock.mockImplementation(refuseToken)

    await expect(verify({ environment: ENVIRONMENT.NAME.PREVIEW })).rejects.toThrow(
      new Error(
        [
          "Polar sandbox could not be read with the token in .env.preview:",
          "Polar sandbox rejects POLAR_ACCESS_TOKEN from .env.preview: create an organisation token in the Polar sandbox and copy it there.",
        ].join("\n"),
      ),
    )
  })

  it("names each scope the token lacks, in the order it reads them, and what on the deployed site needs it too", async () => {
    const insufficientScope = Response.json({ error: "insufficient_scope" }, { status: HTTP.STATUS.FORBIDDEN })
    serve({
      organisation: {},
      refusals: {
        "/v1/discounts/": insufficientScope,
        "/v1/products/": insufficientScope,
        "/v1/webhooks/endpoints": insufficientScope,
        [ORGANIZATION_PATH]: insufficientScope,
      },
    })

    await expect(verify({ environment: ENVIRONMENT.NAME.PRODUCTION })).rejects.toThrow(
      new Error(
        [
          "Polar production could not be read with the token in .env.production:",
          `POLAR_ACCESS_TOKEN in .env.production lacks the ${POLAR.SCOPE.PRODUCTS} scope, which the deployed site needs too: the site reads every price it shows with it (readPolarPrices), and the admin product catalogue and the dashboard's product count list the products with it (getPolarProducts).`,
          `POLAR_ACCESS_TOKEN in .env.production lacks the ${POLAR.SCOPE.DISCOUNTS} scope, which the deployed site needs too: the site reads the regional prices from the regional discounts with it (readPolarPrices).`,
          `POLAR_ACCESS_TOKEN in .env.production lacks the ${POLAR.SCOPE.WEBHOOKS} scope.`,
          `POLAR_ACCESS_TOKEN in .env.production lacks the ${POLAR.SCOPE.ORGANIZATIONS} scope.`,
        ].join("\n"),
      ),
    )
  })

  it.each([
    [
      "a server error",
      new Response("unavailable", { status: HTTP.STATUS.SERVICE_UNAVAILABLE }),
      "Polar API returned a server error: 503 - unavailable",
    ],
    ["an unexpected client error", new Response("gone", { status: 410 }), 'Polar API returned an error: 410 - "gone"'],
  ])("reports %s with the scope of the request", async (_case, response, error) => {
    serve({ organisation: {}, refusals: { "/v1/products/": response } })

    await expect(verify({ environment: ENVIRONMENT.NAME.PREVIEW })).rejects.toThrow(
      `Polar sandbox refused or failed a request that needs ${POLAR.SCOPE.PRODUCTS}: ${error}`,
    )
  })
})

describe("verifyPolar on the tier products", () => {
  it("reports a product ID that names no product of the organisation", async () => {
    await expectPreviewProblems({
      organisation: { products: LICENSE.TIERS.filter((tier) => tier !== LICENSE.TIER.COMPLETE).map((tier) => product({ tier })) },
      problems: ["POLAR_PRODUCT_ID_COMPLETE names no product of the organisation in POLAR_ORGANIZATION_ID."],
    })
  })

  it("reports an archived subscription", async () => {
    await expectPreviewProblems({
      organisation: withProduct({ fields: { is_archived: true, is_recurring: true }, tier: LICENSE.TIER.AGENCY }),
      problems: [
        "The agency product (POLAR_PRODUCT_ID_AGENCY) is archived.",
        "The agency product (POLAR_PRODUCT_ID_AGENCY) is a subscription; it must be a one-time purchase.",
      ],
    })
  })

  it("reports a product whose prices are all archived", async () => {
    await expectPreviewProblems({
      organisation: withProduct({
        fields: { prices: [fixedPrice({ fields: { is_archived: true }, tier: LICENSE.TIER.CORE })] },
        tier: LICENSE.TIER.CORE,
      }),
      problems: ["The core product (POLAR_PRODUCT_ID_CORE) has no price."],
    })
  })

  it("reports a pay-what-you-want price", async () => {
    await expectPreviewProblems({
      organisation: withProduct({ fields: { prices: [customPrice(LICENSE.TIER.CORE)] }, tier: LICENSE.TIER.CORE }),
      problems: ["The core product (POLAR_PRODUCT_ID_CORE) has a custom price; it must have a fixed price."],
    })
  })

  it("reports a price in another currency or of another amount than PRICING.TIER_PRICES", async () => {
    await expectPreviewProblems({
      organisation: withProduct({
        fields: {
          prices: [
            fixedPrice({ fields: { price_amount: 29_900, price_currency: TESTING.POLAR_CURRENCY.EURO }, tier: LICENSE.TIER.COMPLETE }),
          ],
        },
        tier: LICENSE.TIER.COMPLETE,
      }),
      problems: [
        "The complete product (POLAR_PRODUCT_ID_COMPLETE) is priced in EUR instead of USD (DEFAULT_CURRENCY.CODE).",
        "The complete product (POLAR_PRODUCT_ID_COMPLETE) costs 29900 instead of 39900 minor units (PRICING.TIER_PRICES.complete).",
      ],
    })
  })
})

describe("verifyPolar on the licence keys", () => {
  it.each([
    ["no licence-key benefit", [], 0],
    ["two licence-key benefits", [licenseKeys({ tier: LICENSE.TIER.CORE }), licenseKeys({ tier: LICENSE.TIER.CORE })], 2],
  ])("reports %s", async (_case, benefits, count) => {
    await expectPreviewProblems({
      organisation: withProduct({ fields: { benefits }, tier: LICENSE.TIER.CORE }),
      problems: [`The core product (POLAR_PRODUCT_ID_CORE) has ${count} licence-key benefits; it needs exactly one.`],
    })
  })

  it.each([
    ["another limit", { enable_customer_admin: true, limit: 5 }, "5"],
    ["no limit", null, "unlimited"],
  ])("reports keys with %s of activations than LICENSE.ACTIVATION_LIMITS", async (_case, activations, allowed) => {
    await expectPreviewProblems({
      organisation: withProduct({
        fields: { benefits: [licenseKeys({ properties: { activations }, tier: LICENSE.TIER.CORE })] },
        tier: LICENSE.TIER.CORE,
      }),
      problems: [
        `The core product (POLAR_PRODUCT_ID_CORE) issues keys with ${allowed} activations instead of 3 (LICENSE.ACTIVATION_LIMITS.core).`,
      ],
    })
  })

  it("reports keys that expire or are limited in use", async () => {
    await expectPreviewProblems({
      organisation: withProduct({
        fields: {
          benefits: [licenseKeys({ properties: { expires: { timeframe: "year", ttl: 1 }, limit_usage: 100 }, tier: LICENSE.TIER.AGENCY })],
        },
        tier: LICENSE.TIER.AGENCY,
      }),
      problems: [
        "The agency product (POLAR_PRODUCT_ID_AGENCY) issues keys that expire; they must never expire.",
        "The agency product (POLAR_PRODUCT_ID_AGENCY) issues keys with a usage limit; they must have none.",
      ],
    })
  })
})

describe("verifyPolar on the consent checkout field", () => {
  const { label, slug } = WITHDRAWAL.CONSENT_FIELD
  const companyField = attached({ field: textField("company") })
  const optionalConsent = attached({ field: consentField(), required: false })
  const textConsent = attached({ field: textField(slug) })
  const relabelledConsent = attached({ field: consentField({ properties: { form_label: `${label} ` } }) })

  it("reports a product whose checkout does not ask for the consent", async () => {
    await expectPreviewProblems({
      organisation: withCheckoutFields({ fields: [companyField], tier: LICENSE.TIER.CORE }),
      problems: [`The core product (POLAR_PRODUCT_ID_CORE) does not ask for the ${slug} checkout field (WITHDRAWAL.CONSENT_FIELD).`],
    })
  })

  it("reports a consent the buyer may leave unticked", async () => {
    await expectPreviewProblems({
      organisation: withCheckoutFields({ fields: [optionalConsent], tier: LICENSE.TIER.AGENCY }),
      problems: [`The agency product (POLAR_PRODUCT_ID_AGENCY) asks for the ${slug} checkout field without requiring it.`],
    })
  })

  it("reports a consent field that is not a checkbox or whose label differs from the wording in the code", async () => {
    await expectPreviewProblems({
      organisation: withCheckoutFields({ fields: [textConsent], tier: LICENSE.TIER.COMPLETE }),
      problems: [`The ${slug} checkout field is a text field instead of a checkbox.`],
    })
    await expectPreviewProblems({
      organisation: withCheckoutFields({ fields: [relabelledConsent], tier: LICENSE.TIER.COMPLETE }),
      problems: [`The ${slug} checkout field's label differs from WITHDRAWAL.CONSENT_FIELD.label.`],
    })
  })

  it("builds the label from the refund period and the production refund page", () => {
    expect(label).toBe(
      `I ask SaaSy Land to supply my purchase immediately, and I acknowledge that I lose my ${REFUND_TERMS.WITHDRAWAL_DAYS}-day right of withdrawal once supply begins, when my licence key is issued. [Refund Policy](https://saasyland.com/refunds)`,
    )
  })
})

describe("verifyPolar on the webhook endpoints", () => {
  it("reports a missing webhook for the environment's host", async () => {
    await expectPreviewProblems({ organisation: { endpoints: [] }, problems: [`No webhook endpoint posts to ${PREVIEW_WEBHOOK}.`] })
  })

  it("reports a disabled endpoint that sends Slack messages signed with another secret", async () => {
    await expectPreviewProblems({
      organisation: {
        endpoints: [
          webhookEndpoint({ fields: { enabled: false, format: POLAR.WEBHOOK_FORMAT.SLACK, secret: "whsec_other" }, url: PREVIEW_WEBHOOK }),
        ],
      },
      problems: [
        `The webhook endpoint for ${PREVIEW_WEBHOOK} is disabled.`,
        `The webhook endpoint for ${PREVIEW_WEBHOOK} sends slack payloads instead of raw JSON.`,
        `The webhook endpoint for ${PREVIEW_WEBHOOK} signs with another secret than POLAR_WEBHOOK_SECRET in .env.preview.`,
      ],
    })
  })

  it("reports events the handlers need but Polar does not send, and events no handler handles", async () => {
    const unsent = [
      LICENSE.WEBHOOK_EVENTS.onBenefitGrantCreated,
      LICENSE.WEBHOOK_EVENTS.onBenefitGrantRevoked,
      POLAR_WEBHOOK_EVENT.DISCOUNT_CREATED,
      POLAR_WEBHOOK_EVENT.DISCOUNT_DELETED,
      POLAR_WEBHOOK_EVENT.DISCOUNT_UPDATED,
      LICENSE.WEBHOOK_EVENTS.onDisputeCreated,
      LICENSE.WEBHOOK_EVENTS.onDisputeUpdated,
      POLAR_WEBHOOK_EVENT.ORDER_CREATED,
      POLAR_WEBHOOK_EVENT.ORDER_UPDATED,
      POLAR_WEBHOOK_EVENT.PRODUCT_CREATED,
      POLAR_WEBHOOK_EVENT.PRODUCT_UPDATED,
      POLAR_WEBHOOK_EVENT.SUBSCRIPTION_CREATED,
      POLAR_WEBHOOK_EVENT.SUBSCRIPTION_UPDATED,
    ]

    await expectPreviewProblems({
      organisation: {
        endpoints: [
          webhookEndpoint({
            fields: {
              events: [LICENSE.WEBHOOK_EVENTS.onOrderPaid, LICENSE.WEBHOOK_EVENTS.onOrderRefunded, "checkout.created"],
            },
            url: PREVIEW_WEBHOOK,
          }),
        ],
      },
      problems: [
        `The webhook endpoint for ${PREVIEW_WEBHOOK} does not send ${unsent.join(", ")}.`,
        `The webhook endpoint for ${PREVIEW_WEBHOOK} also sends checkout.created, which no area handles (POLAR_EVENTS).`,
      ],
    })
  })

  it("reports a preview endpoint in the production organisation, where real payments would reach preview", async () => {
    serve({ organisation: { endpoints: [webhookEndpoint({ url: PRODUCTION_WEBHOOK }), webhookEndpoint({ url: PREVIEW_WEBHOOK })] } })

    await expect(verify({ environment: ENVIRONMENT.NAME.PRODUCTION })).rejects.toThrow(
      mismatch({
        environment: ENVIRONMENT.NAME.PRODUCTION,
        problems: [`A webhook endpoint posts to ${PREVIEW_WEBHOOK}, the preview host, from this Polar production organisation; remove it.`],
      }),
    )
  })

  it.each([ENVIRONMENT.NAME.DEVELOPMENT, ENVIRONMENT.NAME.PREVIEW] as const)(
    "reports a production endpoint in the sandbox organisation %s uses",
    async (environment) => {
      serve({ organisation: { endpoints: [webhookEndpoint({ url: PREVIEW_WEBHOOK }), webhookEndpoint({ url: PRODUCTION_WEBHOOK })] } })

      await expect(verify({ environment })).rejects.toThrow(
        mismatch({
          environment,
          problems: [
            `A webhook endpoint posts to ${PRODUCTION_WEBHOOK}, the production host, from this Polar sandbox organisation; remove it.`,
          ],
        }),
      )
    },
  )
})

describe("verifyPolar on the organisation", () => {
  it.each([
    ["no feature settings", null],
    ["checkout localization unset", {}],
    ["checkout localization off", { checkout_localization_enabled: false }],
  ])("reports an organisation with %s, whose checkout ignores the buyer's language", async (_case, featureSettings) => {
    await expectPreviewProblems({ organisation: { organization: organization({ featureSettings }) }, problems: [LOCALIZATION_OFF] })
  })

  it.each([POLAR.TAX_BEHAVIOR.INCLUSIVE, POLAR.TAX_BEHAVIOR.EXCLUSIVE])(
    "reports an organisation whose default tax behaviour is %s, which the pricing note does not describe",
    async (taxBehavior) => {
      await expectPreviewProblems({
        organisation: { organization: organization({ featureSettings: { checkout_localization_enabled: true }, taxBehavior }) },
        problems: [TAX_NOT_LOCATION_BASED],
      })
    },
  )
})

const withEmbedHosts = (...embedHosts: readonly string[]): Partial<Testing["polarOrganisation"]> => ({
  organization: organization({
    embedHosts,
    featureSettings: { checkout_localization_enabled: true },
    taxBehavior: POLAR.TAX_BEHAVIOR.LOCATION,
  }),
})

describe("verifyPolar on the hosts that embed the checkout", () => {
  it("reports the preview host when the sandbox organisation lets no host embed its checkout", async () => {
    await expectPreviewProblems({ organisation: withEmbedHosts(), problems: [embedRefused(APP_PREVIEW_DOMAIN)] })
  })

  it("accepts the preview host through a wildcard for the domain's subdomains", async () => {
    serve({ organisation: withEmbedHosts(`*.${APP_DOMAIN}`) })

    await expect(verify({ environment: ENVIRONMENT.NAME.PREVIEW })).resolves.toContain("the hosts that embed the checkout")
  })

  it("reports the production domain, which a wildcard for its subdomains does not cover", async () => {
    serve({ organisation: { ...withEmbedHosts(`*.${APP_DOMAIN}`), endpoints: [webhookEndpoint({ url: PRODUCTION_WEBHOOK })] } })

    await expect(verify({ environment: ENVIRONMENT.NAME.PRODUCTION })).rejects.toThrow(
      mismatch({ environment: ENVIRONMENT.NAME.PRODUCTION, problems: [embedRefused(APP_DOMAIN)] }),
    )
  })

  it("reports each local host of the development server that the sandbox organisation leaves out, port included", async () => {
    const [listed, ...missing] = appHostsForMode(ENVIRONMENT.NAME.DEVELOPMENT)
    serve({ organisation: withEmbedHosts(String(listed), `${APP_DOMAIN}:3000`) })

    await expect(verify({ environment: ENVIRONMENT.NAME.DEVELOPMENT })).rejects.toThrow(
      mismatch({ environment: ENVIRONMENT.NAME.DEVELOPMENT, problems: missing.map((host) => embedRefused(host)) }),
    )
  })
})

describe("the report of the Polar check", () => {
  it("lists every problem at once, in the order organisation, products, webhooks", async () => {
    await expectPreviewProblems({
      organisation: {
        endpoints: [],
        organization: organization({ featureSettings: { checkout_localization_enabled: false } }),
        products: LICENSE.TIERS.map((tier) => product({ fields: { is_archived: tier === LICENSE.TIER.CORE }, tier })),
      },
      problems: [
        LOCALIZATION_OFF,
        "The core product (POLAR_PRODUCT_ID_CORE) is archived.",
        `No webhook endpoint posts to ${PREVIEW_WEBHOOK}.`,
      ],
    })
  })
})
