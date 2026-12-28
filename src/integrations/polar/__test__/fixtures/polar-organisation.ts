import type { models } from "@polar-sh/sdk/2026-10"
import { assert, expect, vi } from "vite-plus/test"

import { appHostsForMode } from "~/src/integrations/cloudflare-workers/workers.hosts"
import { POLAR_SERVER } from "~/src/integrations/polar/polar.boot"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import type { Polar } from "~/src/integrations/polar/polar.types"
import { POLAR_EVENTS, verifyPolar } from "~/src/integrations/polar/polar.verify"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { PRICING } from "~/src/modules/_core/constants/pricing"
import type { Testing } from "~/src/modules/_core/types/testing"
import { LICENSE_TEST_REGIONAL_BANDS } from "~/src/modules/license/__test__/fixtures/polar-product"
import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { WITHDRAWAL } from "~/src/modules/withdrawal/withdrawal.constants"

import { polarDiscount } from "~/src/lib/testing/lib/polar"

import { APP_DOMAIN } from "~/src/presentation/branding"

export const ACCESS_TOKEN = "polar_oat_test"
export const ORGANIZATION_ID = "organization-test"
export const WEBHOOK_SECRET = "whsec_test"
export const CREATED_AT = "2026-11-01T00:00:00.000Z"
export const NOW = Date.parse("2026-11-14T12:00:00.000Z")
export const FAKE_PAGE_SIZE = 2
export const EMBED_HOSTS = [APP_DOMAIN, `*.${APP_DOMAIN}`, ...appHostsForMode(ENVIRONMENT.NAME.DEVELOPMENT)]

export const PREVIEW_WEBHOOK = "https://preview.saasyland.com/api/auth/polar/webhooks"
export const PRODUCTION_WEBHOOK = "https://saasyland.com/api/auth/polar/webhooks"

export const PRODUCT_IDS = {
  [LICENSE.TIER.AGENCY]: "product-agency",
  [LICENSE.TIER.COMPLETE]: "product-complete",
  [LICENSE.TIER.CORE]: "product-core",
} as const satisfies Record<License["select"]["tier"], string>

export const SERVER_HOSTS = {
  [POLAR_SERVER.PRODUCTION]: "api.polar.sh",
  [POLAR_SERVER.SANDBOX]: "sandbox-api.polar.sh",
} as const

export const SERVERS = {
  [ENVIRONMENT.NAME.DEVELOPMENT]: POLAR_SERVER.SANDBOX,
  [ENVIRONMENT.NAME.PREVIEW]: POLAR_SERVER.SANDBOX,
  [ENVIRONMENT.NAME.PRODUCTION]: POLAR_SERVER.PRODUCTION,
} as const satisfies Record<Polar["environment"], string>

export const valuesFor = (environment: Polar["environment"]): Record<string, string> => ({
  AUTH_SECRET: "unrelated",
  POLAR_ACCESS_TOKEN: ACCESS_TOKEN,
  POLAR_ORGANIZATION_ID: ORGANIZATION_ID,
  POLAR_PRODUCT_ID_AGENCY: PRODUCT_IDS[LICENSE.TIER.AGENCY],
  POLAR_PRODUCT_ID_COMPLETE: PRODUCT_IDS[LICENSE.TIER.COMPLETE],
  POLAR_PRODUCT_ID_CORE: PRODUCT_IDS[LICENSE.TIER.CORE],
  POLAR_SERVER: SERVERS[environment],
  POLAR_WEBHOOK_SECRET: WEBHOOK_SECRET,
})

export const fixedPrice = ({
  fields = {},
  tier,
}: {
  readonly fields?: Partial<models.ProductPriceFixed>
  readonly tier: License["select"]["tier"]
}): models.ProductPriceFixed => ({
  amount_type: POLAR.PRICE.TYPE.FIXED,
  created_at: CREATED_AT,
  id: `price-${tier}`,
  is_archived: false,
  modified_at: null,
  price_amount: PRICING.TIER_PRICES[tier] * 100,
  price_currency: DEFAULT_CURRENCY.CODE.toLowerCase(),
  product_id: PRODUCT_IDS[tier],
  source: "catalog",
  tax_behavior: null,
  ...fields,
})

export const customPrice = (tier: License["select"]["tier"]): models.ProductPriceCustom => ({
  amount_type: POLAR.PRICE.TYPE.CUSTOM,
  created_at: CREATED_AT,
  id: `custom-price-${tier}`,
  is_archived: false,
  maximum_amount: null,
  minimum_amount: 100,
  modified_at: null,
  preset_amount: null,
  price_currency: DEFAULT_CURRENCY.CODE.toLowerCase(),
  product_id: PRODUCT_IDS[tier],
  source: "catalog",
  tax_behavior: null,
})

export const BENEFIT_FIELDS = {
  created_at: CREATED_AT,
  deletable: true,
  is_deleted: false,
  metadata: {},
  modified_at: null,
  organization_id: ORGANIZATION_ID,
  selectable: true,
  visibility: "public",
  visibility_configurable: true,
} as const

export const licenseKeys = ({
  properties = {},
  tier,
}: {
  readonly properties?: Partial<models.BenefitLicenseKeysProperties>
  readonly tier: License["select"]["tier"]
}): models.BenefitLicenseKeys => ({
  ...BENEFIT_FIELDS,
  description: `${tier} licence key`,
  id: `license-keys-${tier}`,
  properties: {
    activations: { enable_customer_admin: true, limit: LICENSE.ACTIVATION_LIMITS[tier] },
    expires: null,
    limit_usage: null,
    prefix: "SAASYLAND",
    ...properties,
  },
  type: POLAR.BENEFIT_TYPE.LICENSE_KEYS,
})

export const customBenefit = (tier: License["select"]["tier"]): models.BenefitCustom => ({
  ...BENEFIT_FIELDS,
  description: `${tier} welcome note`,
  id: `custom-${tier}`,
  properties: { note: null },
  type: POLAR.BENEFIT_TYPE.CUSTOM,
})

export const CUSTOM_FIELD_FIELDS = {
  created_at: CREATED_AT,
  metadata: {},
  modified_at: null,
  organization_id: ORGANIZATION_ID,
} as const

export const consentField = (fields: Partial<models.CustomFieldCheckbox> = {}): models.CustomFieldCheckbox => ({
  ...CUSTOM_FIELD_FIELDS,
  id: "consent-field",
  name: WITHDRAWAL.CONSENT_FIELD.name,
  properties: { form_label: WITHDRAWAL.CONSENT_FIELD.label },
  slug: WITHDRAWAL.CONSENT_FIELD.slug,
  type: POLAR.CUSTOM_FIELD_TYPE.CHECKBOX,
  ...fields,
})

export const textField = (slug: string): models.CustomFieldText => ({
  ...CUSTOM_FIELD_FIELDS,
  id: `text-field-${slug}`,
  name: slug,
  properties: { form_label: WITHDRAWAL.CONSENT_FIELD.label },
  slug,
  type: "text",
})

export const attached = ({
  field,
  required = true,
}: {
  readonly field: models.CustomField
  readonly required?: boolean
}): models.AttachedCustomField => ({
  custom_field: field,
  custom_field_id: field.id,
  order: 0,
  required,
})

export const PRODUCT_FIELDS = {
  created_at: CREATED_AT,
  description: null,
  is_archived: false,
  is_recurring: false,
  metadata: {},
  meter_interval: null,
  meter_interval_count: null,
  modified_at: null,
  organization_id: ORGANIZATION_ID,
  recurring_interval: null,
  recurring_interval_count: null,
  trial_interval: null,
  trial_interval_count: null,
  visibility: "public",
} as const

export const product = ({
  fields = {},
  tier,
}: {
  readonly fields?: Partial<models.Product>
  readonly tier: License["select"]["tier"]
}): models.Product => ({
  ...PRODUCT_FIELDS,
  attached_custom_fields: [attached({ field: consentField() })],
  benefits: [licenseKeys({ tier })],
  id: PRODUCT_IDS[tier],
  is_deletable: false,
  medias: [],
  name: tier,
  prices: [fixedPrice({ tier })],
  ...fields,
})

export const webhookEndpoint = ({
  fields = {},
  url,
}: {
  readonly fields?: Partial<models.WebhookEndpoint>
  readonly url: string
}): models.WebhookEndpoint => ({
  api_version: "2026-10",
  created_at: CREATED_AT,
  enabled: true,
  events: POLAR_EVENTS,
  format: POLAR.WEBHOOK_FORMAT.RAW,
  id: `endpoint-${url}`,
  modified_at: null,
  organization_id: ORGANIZATION_ID,
  secret: WEBHOOK_SECRET,
  url,
  uses_standard_webhook_signature: true,
  ...fields,
})

export const organization = ({
  embedHosts = EMBED_HOSTS,
  featureSettings,
  taxBehavior = POLAR.TAX_BEHAVIOR.LOCATION,
}: {
  readonly embedHosts?: readonly string[]
  readonly featureSettings: models.Organization["feature_settings"]
  readonly taxBehavior?: models.Organization["default_tax_behavior"]
}): models.Organization => ({
  account_id: null,
  allow_customer_updates: true,
  avatar_url: null,
  capabilities: {
    api_access: true,
    checkout_payments: true,
    dashboard_access: true,
    payouts: true,
    refunds: true,
    subscription_renewals: true,
  },
  created_at: CREATED_AT,
  customer_email_settings: {
    order_confirmation: true,
    payment_method_expiration_reminder: true,
    subscription_cancellation: true,
    subscription_confirmation: true,
    subscription_cycled: true,
    subscription_cycled_after_trial: true,
    subscription_past_due: true,
    subscription_paused: true,
    subscription_renewal_reminder: true,
    subscription_resumed: true,
    subscription_revoked: true,
    subscription_trial_conversion_reminder: true,
    subscription_uncanceled: true,
    subscription_updated: true,
  },
  customer_portal_settings: { subscription: { update_plan: true, update_seats: true }, usage: { show: true } },
  default_presentment_currency: DEFAULT_CURRENCY.CODE.toLowerCase(),
  default_tax_behavior: taxBehavior,
  details_submitted_at: CREATED_AT,
  dispute_settings: { auto_accept_below_amount: null },
  email: null,
  embed_hosts: [...embedHosts],
  feature_settings: featureSettings,
  id: ORGANIZATION_ID,
  modified_at: null,
  name: "SaaSy Land",
  onboarding_resubmission_requested_at: null,
  payout_account_id: null,
  proration_behavior: "prorate",
  slug: "saasyland",
  socials: [],
  sso_enforced: false,
  status: "active",
  subscription_settings: {
    allow_customer_updates: true,
    allow_multiple_subscriptions: false,
    benefit_revocation_grace_period: 0,
    prevent_trial_abuse: false,
    proration_behavior: "prorate",
  },
  website: null,
})

export const regionalDiscount = ({
  basisPoints,
  countries,
  fields = {},
}: {
  readonly basisPoints: number
  readonly countries: readonly string[]
  readonly fields?: Partial<models.DiscountPercentageOnceForeverDuration>
}): models.Discount => ({
  ...polarDiscount({
    organizationId: ORGANIZATION_ID,
    polarDiscount: {
      basisPoints,
      id: `regional-${basisPoints}`,
      metadata: { [POLAR.DISCOUNT.METADATA.REGIONAL_COUNTRIES]: countries.join(", ") },
      name: `Regional ${basisPoints}`,
      products: [],
    },
  }),
  ...fields,
})

export const REGIONAL_DISCOUNTS = LICENSE_TEST_REGIONAL_BANDS.map(({ basisPoints, countries }) =>
  regionalDiscount({ basisPoints, countries }),
)

export const MATCHING_ORGANISATION: Testing["polarOrganisation"] = {
  discounts: REGIONAL_DISCOUNTS,
  endpoints: [webhookEndpoint({ url: PREVIEW_WEBHOOK })],
  organization: organization({ featureSettings: { checkout_localization_enabled: true } }),
  products: LICENSE.TIERS.map((tier) => product({ tier })),
}

export const TAX_NOT_LOCATION_BASED = `The organisation's default tax behaviour is not ${POLAR.TAX_BEHAVIOR.LOCATION}, which the pricing note promises: VAT included in the EU, sales tax added at checkout in the US, Canada and India; set it to location-based.`

export const LOCALIZATION_OFF =
  "Checkout localization is off for the organisation, so Polar opens every checkout in English whatever locale startCheckout sends (POLAR.CHECKOUT.LANGUAGES); turn it on."

export const embedRefused = (host: string): string =>
  `The organisation does not let ${host} embed its checkout, so the buy buttons there open Polar's checkout page instead of the overlay (openCheckoutOverlay); add ${host} under Settings > Embedding.`

export const fetchMock = vi.fn<(input: string, init: RequestInit) => Promise<Response>>()

export const paginate = ({ items, url }: { readonly items: readonly unknown[]; readonly url: URL }): Response => {
  const end = Number(url.searchParams.get("page")) * FAKE_PAGE_SIZE

  return Response.json({
    items: items.slice(end - FAKE_PAGE_SIZE, end),
    pagination: { max_page: Math.ceil(items.length / FAKE_PAGE_SIZE), total_count: items.length },
  })
}

export const ORGANIZATION_PATH = `/v1/organizations/${ORGANIZATION_ID}`

export const serve = ({
  organisation = {},
  refusals = {},
}: {
  readonly organisation?: Partial<Testing["polarOrganisation"]>
  readonly refusals?: Readonly<Record<string, Response>>
} = {}): void => {
  const { discounts, endpoints, organization: settings, products } = { ...MATCHING_ORGANISATION, ...organisation }
  const lists: Readonly<Record<string, readonly unknown[]>> = {
    "/v1/discounts/": discounts,
    "/v1/products/": products,
    "/v1/webhooks/endpoints": endpoints,
  }

  fetchMock.mockImplementation((input) => {
    const url = new URL(input)
    const refusal = refusals[url.pathname]
    const items = lists[url.pathname]

    if (refusal) {
      return Promise.resolve(refusal.clone())
    }

    if (url.pathname === ORGANIZATION_PATH) {
      return Promise.resolve(Response.json(settings))
    }

    assert(items, `unexpected request to ${url.href}`)

    return Promise.resolve(paginate({ items, url }))
  })
}

export const verify = ({
  environment,
  values = valuesFor(environment),
}: {
  readonly environment: Polar["environment"]
  readonly values?: Readonly<Record<string, string | undefined>>
}): Promise<string> => verifyPolar({ environment, values })

export const mismatch = ({
  environment,
  problems = [],
}: {
  readonly environment: Polar["environment"]
  readonly problems?: readonly string[]
}): Error => new Error([`Polar ${SERVERS[environment]} does not match the code for ${environment}:`, ...problems].join("\n"))

export const expectPreviewProblems = async ({
  organisation,
  problems = [],
}: {
  readonly organisation: Partial<Testing["polarOrganisation"]>
  readonly problems?: readonly string[]
}): Promise<void> => {
  serve({ organisation })

  await expect(verify({ environment: ENVIRONMENT.NAME.PREVIEW })).rejects.toThrow(
    mismatch({ environment: ENVIRONMENT.NAME.PREVIEW, problems: [...problems] }),
  )
}

export const withProduct = ({
  fields,
  tier,
}: {
  readonly fields: Partial<models.Product>
  readonly tier: License["select"]["tier"]
}): Partial<Testing["polarOrganisation"]> => ({
  products: LICENSE.TIERS.map((each) => product({ fields: each === tier ? fields : {}, tier: each })),
})

export const withCheckoutFields = ({
  fields = [],
  tier,
}: {
  readonly fields?: readonly models.AttachedCustomField[]
  readonly tier: License["select"]["tier"]
}): Partial<Testing["polarOrganisation"]> => withProduct({ fields: { attached_custom_fields: [...fields] }, tier })

export const requestedUrls = (): URL[] => fetchMock.mock.calls.map(([input]) => new URL(input))
