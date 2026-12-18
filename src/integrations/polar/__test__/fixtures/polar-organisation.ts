import type { models } from "@polar-sh/sdk/2026-10"
import { expect, vi } from "vite-plus/test"

import { LOCAL_HOSTS } from "~/src/platform/local-server"
import { JSON_NULL } from "~/src/platform/testing/lib/json-null"
import { polarDiscount } from "~/src/platform/testing/lib/polar"

import { POLAR_SERVER } from "~/src/integrations/polar/polar.boot"
import {
  POLAR_BENEFIT_TYPE,
  POLAR_CUSTOM_FIELD_TYPE,
  POLAR_DISCOUNT_METADATA,
  POLAR_PRICE_TYPE,
  POLAR_TAX_BEHAVIOR,
  POLAR_WEBHOOK_FORMAT,
} from "~/src/integrations/polar/polar.constants"
import { type PolarEnvironment, WITHDRAWAL_CONSENT_FIELD, verifyPolar } from "~/src/integrations/polar/polar.verify"
import { POLAR_EVENTS } from "~/src/integrations/polar/polar.webhooks"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { LICENSE_TEST_REGIONAL_BANDS } from "~/src/modules/license/__test__/fixtures/polar-product"
import { LICENSE_ACTIVATION_LIMITS, LICENSE_TIER, LICENSE_TIERS, type LicenseTier } from "~/src/modules/license/license.constants"

import { TIER_PRICES } from "~/src/data/license"

import { APP_DOMAIN } from "~/src/presentation/branding"

export const ACCESS_TOKEN = "polar_oat_test"
export const ORGANIZATION_ID = "organization-test"
export const WEBHOOK_SECRET = "whsec_test"
export const CREATED_AT = "2026-11-01T00:00:00.000Z"
export const NOW = Date.parse("2026-11-14T12:00:00.000Z")
export const FAKE_PAGE_SIZE = 2
export const EMBED_HOSTS = [APP_DOMAIN, `*.${APP_DOMAIN}`, ...LOCAL_HOSTS]

export const PREVIEW_WEBHOOK = "https://preview.saasyland.com/api/auth/polar/webhooks"
export const PRODUCTION_WEBHOOK = "https://saasyland.com/api/auth/polar/webhooks"

export const PRODUCT_IDS = {
  [LICENSE_TIER.AGENCY]: "product-agency",
  [LICENSE_TIER.COMPLETE]: "product-complete",
  [LICENSE_TIER.CORE]: "product-core",
} as const satisfies Record<LicenseTier, string>

export const SERVER_HOSTS = {
  [POLAR_SERVER.PRODUCTION]: "api.polar.sh",
  [POLAR_SERVER.SANDBOX]: "sandbox-api.polar.sh",
} as const

export const SERVERS = {
  [ENVIRONMENT.DEVELOPMENT]: POLAR_SERVER.SANDBOX,
  [ENVIRONMENT.PREVIEW]: POLAR_SERVER.SANDBOX,
  [ENVIRONMENT.PRODUCTION]: POLAR_SERVER.PRODUCTION,
} as const satisfies Record<PolarEnvironment, string>

export const valuesFor = (environment: PolarEnvironment): Record<string, string> => ({
  AUTH_SECRET: "unrelated",
  POLAR_ACCESS_TOKEN: ACCESS_TOKEN,
  POLAR_ORGANIZATION_ID: ORGANIZATION_ID,
  POLAR_PRODUCT_ID_AGENCY: PRODUCT_IDS[LICENSE_TIER.AGENCY],
  POLAR_PRODUCT_ID_COMPLETE: PRODUCT_IDS[LICENSE_TIER.COMPLETE],
  POLAR_PRODUCT_ID_CORE: PRODUCT_IDS[LICENSE_TIER.CORE],
  POLAR_SERVER: SERVERS[environment],
  POLAR_WEBHOOK_SECRET: WEBHOOK_SECRET,
})

export const fixedPrice = ({
  fields = {},
  tier,
}: {
  readonly fields?: Partial<models.ProductPriceFixed>
  readonly tier: LicenseTier
}): models.ProductPriceFixed => ({
  amount_type: POLAR_PRICE_TYPE.FIXED,
  created_at: CREATED_AT,
  id: `price-${tier}`,
  is_archived: false,
  modified_at: JSON_NULL,
  price_amount: TIER_PRICES[tier] * 100,
  price_currency: DEFAULT_CURRENCY_CODE.toLowerCase(),
  product_id: PRODUCT_IDS[tier],
  source: "catalog",
  tax_behavior: JSON_NULL,
  ...fields,
})

export const customPrice = (tier: LicenseTier): models.ProductPriceCustom => ({
  amount_type: POLAR_PRICE_TYPE.CUSTOM,
  created_at: CREATED_AT,
  id: `custom-price-${tier}`,
  is_archived: false,
  maximum_amount: JSON_NULL,
  minimum_amount: 100,
  modified_at: JSON_NULL,
  preset_amount: JSON_NULL,
  price_currency: DEFAULT_CURRENCY_CODE.toLowerCase(),
  product_id: PRODUCT_IDS[tier],
  source: "catalog",
  tax_behavior: JSON_NULL,
})

export const BENEFIT_FIELDS = {
  created_at: CREATED_AT,
  deletable: true,
  is_deleted: false,
  metadata: {},
  modified_at: JSON_NULL,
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
  readonly tier: LicenseTier
}): models.BenefitLicenseKeys => ({
  ...BENEFIT_FIELDS,
  description: `${tier} licence key`,
  id: `license-keys-${tier}`,
  properties: {
    activations: { enable_customer_admin: true, limit: LICENSE_ACTIVATION_LIMITS[tier] },
    expires: JSON_NULL,
    limit_usage: JSON_NULL,
    prefix: "SAASYLAND",
    ...properties,
  },
  type: POLAR_BENEFIT_TYPE.LICENSE_KEYS,
})

export const customBenefit = (tier: LicenseTier): models.BenefitCustom => ({
  ...BENEFIT_FIELDS,
  description: `${tier} welcome note`,
  id: `custom-${tier}`,
  properties: { note: JSON_NULL },
  type: POLAR_BENEFIT_TYPE.CUSTOM,
})

export const CUSTOM_FIELD_FIELDS = {
  created_at: CREATED_AT,
  metadata: {},
  modified_at: JSON_NULL,
  organization_id: ORGANIZATION_ID,
} as const

export const consentField = (fields: Partial<models.CustomFieldCheckbox> = {}): models.CustomFieldCheckbox => ({
  ...CUSTOM_FIELD_FIELDS,
  id: "consent-field",
  name: WITHDRAWAL_CONSENT_FIELD.name,
  properties: { form_label: WITHDRAWAL_CONSENT_FIELD.label },
  slug: WITHDRAWAL_CONSENT_FIELD.slug,
  type: POLAR_CUSTOM_FIELD_TYPE.CHECKBOX,
  ...fields,
})

export const textField = (slug: string): models.CustomFieldText => ({
  ...CUSTOM_FIELD_FIELDS,
  id: `text-field-${slug}`,
  name: slug,
  properties: { form_label: WITHDRAWAL_CONSENT_FIELD.label },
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
  description: JSON_NULL,
  is_archived: false,
  is_recurring: false,
  metadata: {},
  meter_interval: JSON_NULL,
  meter_interval_count: JSON_NULL,
  modified_at: JSON_NULL,
  organization_id: ORGANIZATION_ID,
  recurring_interval: JSON_NULL,
  recurring_interval_count: JSON_NULL,
  trial_interval: JSON_NULL,
  trial_interval_count: JSON_NULL,
  visibility: "public",
} as const

export const product = ({
  fields = {},
  tier,
}: {
  readonly fields?: Partial<models.Product>
  readonly tier: LicenseTier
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
  format: POLAR_WEBHOOK_FORMAT.RAW,
  id: `endpoint-${url}`,
  modified_at: JSON_NULL,
  organization_id: ORGANIZATION_ID,
  secret: WEBHOOK_SECRET,
  url,
  uses_standard_webhook_signature: true,
  ...fields,
})

export const organization = ({
  embedHosts = EMBED_HOSTS,
  featureSettings,
  taxBehavior = POLAR_TAX_BEHAVIOR.LOCATION,
}: {
  readonly embedHosts?: readonly string[]
  readonly featureSettings: models.Organization["feature_settings"]
  readonly taxBehavior?: models.Organization["default_tax_behavior"]
}): models.Organization => ({
  account_id: JSON_NULL,
  allow_customer_updates: true,
  avatar_url: JSON_NULL,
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
  default_presentment_currency: DEFAULT_CURRENCY_CODE.toLowerCase(),
  default_tax_behavior: taxBehavior,
  details_submitted_at: CREATED_AT,
  dispute_settings: { auto_accept_below_amount: JSON_NULL },
  email: JSON_NULL,
  embed_hosts: [...embedHosts],
  feature_settings: featureSettings,
  id: ORGANIZATION_ID,
  modified_at: JSON_NULL,
  name: "SaaSy Land",
  onboarding_resubmission_requested_at: JSON_NULL,
  payout_account_id: JSON_NULL,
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
  website: JSON_NULL,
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
      id: `regional-${String(basisPoints)}`,
      metadata: { [POLAR_DISCOUNT_METADATA.REGIONAL_COUNTRIES]: countries.join(", ") },
      name: `Regional ${String(basisPoints)}`,
      products: [],
    },
  }),
  ...fields,
})

export const REGIONAL_DISCOUNTS = LICENSE_TEST_REGIONAL_BANDS.map(({ basisPoints, countries }) =>
  regionalDiscount({ basisPoints, countries }),
)

export interface PolarOrganisation {
  readonly discounts: readonly models.Discount[]
  readonly endpoints: readonly models.WebhookEndpoint[]
  readonly organization: models.Organization
  readonly products: readonly models.Product[]
}

export const MATCHING_ORGANISATION: PolarOrganisation = {
  discounts: REGIONAL_DISCOUNTS,
  endpoints: [webhookEndpoint({ url: PREVIEW_WEBHOOK })],
  organization: organization({ featureSettings: { checkout_localization_enabled: true } }),
  products: LICENSE_TIERS.map((tier) => product({ tier })),
}

export const TAX_NOT_LOCATION_BASED = `The organisation's default tax behaviour is not ${POLAR_TAX_BEHAVIOR.LOCATION}, which the pricing note promises: VAT included in the EU, sales tax added at checkout in the US, Canada and India; set it to location-based.`

export const LOCALIZATION_OFF =
  "Checkout localization is off for the organisation, so Polar opens every checkout in English whatever locale startCheckout sends (POLAR_CHECKOUT_LANGUAGES); turn it on."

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
}: { readonly organisation?: Partial<PolarOrganisation>; readonly refusals?: Readonly<Record<string, Response>> } = {}): void => {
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

    if (refusal !== undefined) {
      return Promise.resolve(refusal.clone())
    }

    if (url.pathname === ORGANIZATION_PATH) {
      return Promise.resolve(Response.json(settings))
    }

    if (items === undefined) {
      return Promise.reject(new Error(`unexpected request to ${url.href}`))
    }

    return Promise.resolve(paginate({ items, url }))
  })
}

export const verify = ({
  environment,
  values = valuesFor(environment),
}: {
  readonly environment: PolarEnvironment
  readonly values?: Readonly<Record<string, string | undefined>>
}): Promise<string> => verifyPolar({ environment, values })

export const mismatch = ({
  environment,
  problems = [],
}: {
  readonly environment: PolarEnvironment
  readonly problems?: readonly string[]
}): Error => new Error([`Polar ${SERVERS[environment]} does not match the code for ${environment}:`, ...problems].join("\n"))

export const expectPreviewProblems = async ({
  organisation,
  problems = [],
}: {
  readonly organisation: Partial<PolarOrganisation>
  readonly problems?: readonly string[]
}): Promise<void> => {
  serve({ organisation })

  await expect(verify({ environment: ENVIRONMENT.PREVIEW })).rejects.toThrow(
    mismatch({ environment: ENVIRONMENT.PREVIEW, problems: [...problems] }),
  )
}

export const withProduct = ({
  fields,
  tier,
}: {
  readonly fields: Partial<models.Product>
  readonly tier: LicenseTier
}): Partial<PolarOrganisation> => ({
  products: LICENSE_TIERS.map((each) => product({ fields: each === tier ? fields : {}, tier: each })),
})

export const withCheckoutFields = ({
  fields = [],
  tier,
}: {
  readonly fields?: readonly models.AttachedCustomField[]
  readonly tier: LicenseTier
}): Partial<PolarOrganisation> => withProduct({ fields: { attached_custom_fields: [...fields] }, tier })

export const requestedUrls = (): URL[] => fetchMock.mock.calls.map(([input]) => new URL(input))
