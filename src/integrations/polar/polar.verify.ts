import { createPolarCore, type models } from "@polar-sh/sdk/2026-10"
import { createDiscountsService } from "@polar-sh/sdk/2026-10/services/discounts"
import { createOrganizationsService } from "@polar-sh/sdk/2026-10/services/organizations"
import { createProductsService } from "@polar-sh/sdk/2026-10/services/products"
import { createWebhooksService } from "@polar-sh/sdk/2026-10/services/webhooks"
import * as zod from "zod"

import { appHostsForMode } from "~/src/platform/hosts"

import { POLAR_SERVER } from "~/src/integrations/polar/polar.boot"
import {
  POLAR_BASIS_POINTS_PER_WHOLE,
  POLAR_BENEFIT_TYPE,
  POLAR_CUSTOM_FIELD_TYPE,
  POLAR_DISCOUNT_METADATA,
  POLAR_PAGE_SIZE,
  POLAR_PRICE_TYPE,
  POLAR_SCOPE,
  POLAR_TAX_BEHAVIOR,
  POLAR_WEBHOOK_FORMAT,
  type PolarScope,
} from "~/src/integrations/polar/polar.constants"
import { isPolarStatus } from "~/src/integrations/polar/polar.errors"
import { regionalCountries } from "~/src/integrations/polar/polar.utils"
import { POLAR_EVENTS } from "~/src/integrations/polar/polar.webhooks"

import { DEPLOYED_HOSTS, ENVIRONMENT, HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { toMinorUnits } from "~/src/modules/_core/utils/currency"
import { countryCodeField } from "~/src/modules/_core/utils/zod-fields"
import {
  LICENSE_ACTIVATION_LIMITS,
  LICENSE_CHECKOUT_FIELD,
  LICENSE_TIER,
  LICENSE_TIERS,
  type LicenseTier,
} from "~/src/modules/license/license.constants"
import { PPP_PERCENT, PPP_TIERS } from "~/src/modules/license/license.pricing"

import { TIER_PRICES } from "~/src/data/license"
import { REFUND_TERMS } from "~/src/data/refunds"

import { APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

export const WITHDRAWAL_CONSENT_FIELD = {
  label: `I ask ${APP_NAME} to supply my purchase immediately, and I acknowledge that I lose my ${String(REFUND_TERMS.WITHDRAWAL_DAYS)}-day right of withdrawal once supply begins, when my licence key is issued. [Refund Policy](https://${DEPLOYED_HOSTS[ENVIRONMENT.PRODUCTION]}${ROUTES.REFUNDS})`,
  name: "Consent to immediate supply",
  slug: LICENSE_CHECKOUT_FIELD.WITHDRAWAL_CONSENT,
  type: POLAR_CUSTOM_FIELD_TYPE.CHECKBOX,
} as const

const SITE_SCOPE_USES: Readonly<Partial<Record<PolarScope, string>>> = {
  [POLAR_SCOPE.DISCOUNTS]: "the site reads the regional prices from the regional discounts with it (readPolarPrices)",
  [POLAR_SCOPE.PRODUCTS]:
    "the site reads every price it shows with it (readPolarPrices), and the admin product catalogue and the dashboard's product count list the products with it (getPolarProducts)",
}

const POLAR_SERVER_BY_ENVIRONMENT = {
  [ENVIRONMENT.DEVELOPMENT]: POLAR_SERVER.SANDBOX,
  [ENVIRONMENT.PREVIEW]: POLAR_SERVER.SANDBOX,
  [ENVIRONMENT.PRODUCTION]: POLAR_SERVER.PRODUCTION,
} as const

export type PolarEnvironment = keyof typeof POLAR_SERVER_BY_ENVIRONMENT

type PolarServer = (typeof POLAR_SERVER)[keyof typeof POLAR_SERVER]

const PRODUCT_ID_KEYS = {
  [LICENSE_TIER.AGENCY]: "POLAR_PRODUCT_ID_AGENCY",
  [LICENSE_TIER.COMPLETE]: "POLAR_PRODUCT_ID_COMPLETE",
  [LICENSE_TIER.CORE]: "POLAR_PRODUCT_ID_CORE",
} as const satisfies Record<LicenseTier, string>

const ANY_SUBDOMAIN = "*."

const settingValue = zod.string().trim().nonempty()

const settingsSchema = zod.object({
  POLAR_ACCESS_TOKEN: settingValue,
  POLAR_ORGANIZATION_ID: settingValue,
  POLAR_PRODUCT_ID_AGENCY: settingValue,
  POLAR_PRODUCT_ID_COMPLETE: settingValue,
  POLAR_PRODUCT_ID_CORE: settingValue,
  POLAR_SERVER: zod.enum(POLAR_SERVER),
  POLAR_WEBHOOK_SECRET: settingValue,
})

type Settings = zod.infer<typeof settingsSchema>

interface Source {
  readonly file: string
  readonly server: PolarServer
}

interface PolarState {
  readonly discounts: readonly models.Discount[]
  readonly endpoints: readonly models.WebhookEndpoint[]
  readonly organizations: readonly models.Organization[]
  readonly products: readonly models.Product[]
}

type Check = readonly [failed: boolean, problem: string]

const DEPLOYED_ENVIRONMENTS = Object.keys(DEPLOYED_HOSTS).filter((name): name is keyof typeof DEPLOYED_HOSTS => name in DEPLOYED_HOSTS)

const failing = (checks: readonly Check[]): string[] => checks.filter(([failed]) => failed).map(([, problem]) => problem)

const webhookUrl = (host: string): string => `https://${host}${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.POLAR.WEBHOOKS}`

const readSettings = ({
  source: { file, server },
  values,
}: {
  readonly source: Source
  readonly values: Readonly<Record<string, string | undefined>>
}): Settings => {
  const parsed = settingsSchema.safeParse(values)

  if (!parsed.success) {
    throw new Error(`Set ${[...new Set(parsed.error.issues.map(({ path }) => path.join(".")))].join(", ")} in ${file}.`)
  }

  if (parsed.data.POLAR_SERVER !== server) {
    throw new Error(`Set POLAR_SERVER=${server} in ${file}: this environment must use the Polar ${server} server.`)
  }

  return parsed.data
}

const lacksScope = ({ file, scope }: { readonly file: string; readonly scope: PolarScope }): string => {
  const use = SITE_SCOPE_USES[scope]

  if (use === undefined) {
    return `POLAR_ACCESS_TOKEN in ${file} lacks the ${scope} scope.`
  }

  return `POLAR_ACCESS_TOKEN in ${file} lacks the ${scope} scope, which the deployed site needs too: ${use}.`
}

const describeRefusal = ({
  error,
  scope,
  source: { file, server },
}: {
  readonly error: unknown
  readonly scope: PolarScope
  readonly source: Source
}): string => {
  if (isPolarStatus(error, HTTP_STATUS.UNAUTHORIZED)) {
    return `Polar ${server} rejects POLAR_ACCESS_TOKEN from ${file}: create an organisation token in the Polar ${server} and copy it there.`
  }

  if (isPolarStatus(error, HTTP_STATUS.FORBIDDEN)) {
    return lacksScope({ file, scope })
  }

  return `Polar ${server} refused or failed a request that needs ${scope}: ${String(error)}`
}

interface Listing<Item> {
  readonly items: readonly Item[]
  readonly refusal?: string
}

const listAll = async <Item>({
  items,
  scope,
  source,
}: {
  readonly items: AsyncIterable<Item>
  readonly scope: PolarScope
  readonly source: Source
}): Promise<Listing<Item>> => {
  try {
    return { items: await Array.fromAsync(items) }
  } catch (error) {
    return { items: [], refusal: describeRefusal({ error, scope, source }) }
  }
}

const readOne = async <Item>({
  item,
  scope,
  source,
}: {
  readonly item: Promise<Item>
  readonly scope: PolarScope
  readonly source: Source
}): Promise<Listing<Item>> => {
  try {
    return { items: [await item] }
  } catch (error) {
    return { items: [], refusal: describeRefusal({ error, scope, source }) }
  }
}

const readPolar = async ({ settings, source }: { readonly settings: Settings; readonly source: Source }): Promise<PolarState> => {
  const polar = createPolarCore({ accessToken: settings.POLAR_ACCESS_TOKEN, environment: source.server })
  const query = { limit: POLAR_PAGE_SIZE, organization_id: settings.POLAR_ORGANIZATION_ID }

  const [products, discounts, endpoints, organizations] = await Promise.all([
    listAll({ items: createProductsService(polar).iterList(query), scope: POLAR_SCOPE.PRODUCTS, source }),
    listAll({ items: createDiscountsService(polar).iterList(query), scope: POLAR_SCOPE.DISCOUNTS, source }),
    listAll({ items: createWebhooksService(polar).iterListWebhookEndpoints(query), scope: POLAR_SCOPE.WEBHOOKS, source }),
    readOne({ item: createOrganizationsService(polar).get(settings.POLAR_ORGANIZATION_ID), scope: POLAR_SCOPE.ORGANIZATIONS, source }),
  ])
  const refusals = new Set(
    [products.refusal, discounts.refusal, endpoints.refusal, organizations.refusal].filter((refusal) => refusal !== undefined),
  )

  if (refusals.size > 0) {
    throw new Error([`Polar ${source.server} could not be read with the token in ${source.file}:`, ...refusals].join("\n"))
  }

  return { discounts: discounts.items, endpoints: endpoints.items, organizations: organizations.items, products: products.items }
}

const allowsHost = ({ embedHosts, host }: { readonly embedHosts: readonly string[]; readonly host: string }): boolean =>
  embedHosts.some((entry) => entry === host || (entry.startsWith(ANY_SUBDOMAIN) && host.endsWith(entry.slice(ANY_SUBDOMAIN.length - 1))))

const embedProblems = ({
  environment,
  organizations,
}: {
  readonly environment: PolarEnvironment
  readonly organizations: readonly models.Organization[]
}): string[] =>
  appHostsForMode(environment)
    .filter((host) => !organizations.some(({ embed_hosts: embedHosts }) => allowsHost({ embedHosts, host })))
    .map(
      (host) =>
        `The organisation does not let ${host} embed its checkout, so the buy buttons there open Polar's checkout page instead of the overlay (openCheckoutOverlay); add ${host} under Settings > Embedding.`,
    )

const organizationProblems = (organizations: readonly models.Organization[]): string[] =>
  failing([
    [
      !organizations.some((organization) => organization.feature_settings?.checkout_localization_enabled === true),
      "Checkout localization is off for the organisation, so Polar opens every checkout in English whatever locale startCheckout sends (POLAR_CHECKOUT_LANGUAGES); turn it on.",
    ],
    [
      !organizations.some((organization) => organization.default_tax_behavior === POLAR_TAX_BEHAVIOR.LOCATION),
      `The organisation's default tax behaviour is not ${POLAR_TAX_BEHAVIOR.LOCATION}, which the pricing note promises: VAT included in the EU, sales tax added at checkout in the US, Canada and India; set it to location-based.`,
    ],
  ])

const priceProblems = ({
  label,
  product,
  tier,
}: {
  readonly label: string
  readonly product: models.Product
  readonly tier: LicenseTier
}): string[] => {
  const prices = product.prices.filter(({ is_archived: archived }) => !archived)
  const amount = toMinorUnits({ amount: TIER_PRICES[tier], currency: DEFAULT_CURRENCY_CODE })

  return [
    ...failing([[prices.length === 0, `${label} has no price.`]]),
    ...prices.flatMap((price) => {
      if (price.amount_type !== POLAR_PRICE_TYPE.FIXED) {
        return [`${label} has a ${price.amount_type} price; it must have a fixed price.`]
      }

      const currency = price.price_currency.toUpperCase()

      return failing([
        [
          currency !== DEFAULT_CURRENCY_CODE,
          `${label} is priced in ${currency} instead of ${DEFAULT_CURRENCY_CODE} (DEFAULT_CURRENCY_CODE).`,
        ],
        [
          price.price_amount !== amount,
          `${label} costs ${String(price.price_amount)} instead of ${String(amount)} minor units (TIER_PRICES.${tier}).`,
        ],
      ])
    }),
  ]
}

const licenseKeyProblems = ({
  label,
  product,
  tier,
}: {
  readonly label: string
  readonly product: models.Product
  readonly tier: LicenseTier
}): string[] => {
  const licenseKeys = product.benefits.filter((benefit) => benefit.type === POLAR_BENEFIT_TYPE.LICENSE_KEYS)
  const [licenseKey, ...extraLicenseKeys] = licenseKeys

  if (licenseKey === undefined || extraLicenseKeys.length > 0) {
    return [`${label} has ${String(licenseKeys.length)} licence-key benefits; it needs exactly one.`]
  }

  const { activations, expires, limit_usage: usageLimit } = licenseKey.properties
  const limit = LICENSE_ACTIVATION_LIMITS[tier]

  return failing([
    [
      activations?.limit !== limit,
      `${label} issues keys with ${String(activations?.limit ?? "unlimited")} activations instead of ${String(limit)} (LICENSE_ACTIVATION_LIMITS.${tier}).`,
    ],
    [expires !== null, `${label} issues keys that expire; they must never expire.`],
    [usageLimit !== null, `${label} issues keys with a usage limit; they must have none.`],
  ])
}

const consentFieldProblems = ({ label, product }: { readonly label: string; readonly product: models.Product }): string[] => {
  const { slug } = WITHDRAWAL_CONSENT_FIELD
  const attached = product.attached_custom_fields.find(({ custom_field: field }) => field.slug === slug)

  if (attached === undefined) {
    return [`${label} does not ask for the ${slug} checkout field (WITHDRAWAL_CONSENT_FIELD).`]
  }

  const { custom_field: field, required } = attached

  return failing([
    [!required, `${label} asks for the ${slug} checkout field without requiring it.`],
    [field.type !== WITHDRAWAL_CONSENT_FIELD.type, `The ${slug} checkout field is a ${field.type} field instead of a checkbox.`],
    [
      field.properties.form_label !== WITHDRAWAL_CONSENT_FIELD.label,
      `The ${slug} checkout field's label differs from WITHDRAWAL_CONSENT_FIELD.label.`,
    ],
  ])
}

const productProblems = ({
  products,
  settings,
  tier,
}: {
  readonly products: readonly models.Product[]
  readonly settings: Settings
  readonly tier: LicenseTier
}): string[] => {
  const key = PRODUCT_ID_KEYS[tier]
  const product = products.find(({ id }) => id === settings[key])
  const label = `The ${tier} product (${key})`

  if (product === undefined) {
    return [`${key} names no product of the organisation in POLAR_ORGANIZATION_ID.`]
  }

  return [
    ...failing([
      [product.is_archived, `${label} is archived.`],
      [product.is_recurring, `${label} is a subscription; it must be a one-time purchase.`],
    ]),
    ...priceProblems({ label, product, tier }),
    ...licenseKeyProblems({ label, product, tier }),
    ...consentFieldProblems({ label, product }),
  ]
}

interface RegionalBand {
  readonly countries: readonly string[]
  readonly discount: models.Discount
  readonly label: string
}

const regionalBands = (discounts: readonly models.Discount[]): RegionalBand[] =>
  discounts.flatMap((discount) => {
    const countries = regionalCountries(discount)

    return countries === undefined ? [] : [{ countries, discount, label: `The regional discount ${discount.name} (${discount.id})` }]
  })

const bandProblems = ({
  productIds,
  regionalBand: { countries, discount, label },
}: {
  readonly productIds: readonly string[]
  readonly regionalBand: RegionalBand
}): string[] => {
  const invalid = countries.filter((country) => !countryCodeField.safeParse(country).success)
  const missed = productIds.filter((productId) => discount.products.length > 0 && !discount.products.some(({ id }) => id === productId))

  return failing([
    [!("basis_points" in discount), `${label} takes a fixed amount off; a regional discount takes a percentage.`],
    [
      invalid.length > 0,
      `${label} lists ${invalid.join(", ")} in ${POLAR_DISCOUNT_METADATA.REGIONAL_COUNTRIES}, which are not ISO 3166-1 alpha-2 country codes.`,
    ],
    [missed.length > 0, `${label} does not apply to ${missed.join(", ")}, so that tier would show no regional price.`],
  ])
}

const overlapProblems = (bands: readonly RegionalBand[]): string[] =>
  [...new Set(bands.flatMap(({ countries }) => countries))].flatMap((country) => {
    const holders = bands.filter(({ countries }) => countries.includes(country))

    return failing([
      [
        holders.length > 1,
        `${country} is in ${String(holders.length)} regional discounts (${holders.map(({ label }) => label).join(", ")}); keep it in one.`,
      ],
    ])
  })

const sameCountries = ({ first, second }: { readonly first: readonly string[]; readonly second: readonly string[] }): boolean =>
  first.length === second.length && first.every((country) => second.includes(country))

const checkoutBandProblems = (bands: readonly RegionalBand[]): string[] =>
  PPP_TIERS.flatMap(({ countries, multiplier }) => {
    const percent = Math.round((1 - multiplier) * PPP_PERCENT)
    const basisPoints = (percent * POLAR_BASIS_POINTS_PER_WHOLE) / PPP_PERCENT
    const matching = bands.some(
      ({ discount, ...band }) =>
        "basis_points" in discount && discount.basis_points === basisPoints && sameCountries({ first: band.countries, second: countries }),
    )

    return failing([
      [
        !matching,
        `No regional discount takes ${String(percent)}% off for ${countries.join(", ")}, the PPP_TIERS band the licence checkout charges.`,
      ],
    ])
  })

const regionalProblems = ({
  discounts,
  settings,
}: {
  readonly discounts: readonly models.Discount[]
  readonly settings: Settings
}): string[] => {
  const bands = regionalBands(discounts)
  const productIds = LICENSE_TIERS.map((tier) => settings[PRODUCT_ID_KEYS[tier]])

  return [
    ...bands.flatMap((band) => bandProblems({ productIds, regionalBand: band })),
    ...overlapProblems(bands),
    ...checkoutBandProblems(bands),
  ]
}

interface WebhookContext {
  readonly endpoints: readonly models.WebhookEndpoint[]
  readonly file: string
  readonly secret: string
}

const endpointProblems = ({
  context,
  webhookEndpoint: { enabled, events, format, secret, url },
}: {
  readonly context: WebhookContext
  readonly webhookEndpoint: models.WebhookEndpoint
}): string[] => {
  const missing = POLAR_EVENTS.filter((event) => !events.includes(event))
  const unhandled = events.filter((event) => !POLAR_EVENTS.includes(event))

  return failing([
    [!enabled, `The webhook endpoint for ${url} is disabled.`],
    [format !== POLAR_WEBHOOK_FORMAT.RAW, `The webhook endpoint for ${url} sends ${format} payloads instead of raw JSON.`],
    [secret !== context.secret, `The webhook endpoint for ${url} signs with another secret than POLAR_WEBHOOK_SECRET in ${context.file}.`],
    [missing.length > 0, `The webhook endpoint for ${url} does not send ${missing.join(", ")}.`],
    [unhandled.length > 0, `The webhook endpoint for ${url} also sends ${unhandled.join(", ")}, which no area handles (POLAR_EVENTS).`],
  ])
}

const ownWebhookProblems = ({ context, url }: { readonly context: WebhookContext; readonly url: string }): string[] => {
  const matching = context.endpoints.filter((endpoint) => endpoint.url === url)

  return [
    ...failing([[matching.length === 0, `No webhook endpoint posts to ${url}.`]]),
    ...matching.flatMap((endpoint) => endpointProblems({ context, webhookEndpoint: endpoint })),
  ]
}

const foreignWebhookProblems = ({
  endpoints,
  server,
}: {
  readonly endpoints: readonly models.WebhookEndpoint[]
  readonly server: PolarServer
}): string[] =>
  endpoints.flatMap(({ url }) =>
    DEPLOYED_ENVIRONMENTS.filter((name) => POLAR_SERVER_BY_ENVIRONMENT[name] !== server && DEPLOYED_HOSTS[name] === new URL(url).host).map(
      (name) => `A webhook endpoint posts to ${url}, the ${name} host, from this Polar ${server} organisation; remove it.`,
    ),
  )

const ownWebhookUrls = (environment: PolarEnvironment): string[] =>
  DEPLOYED_ENVIRONMENTS.filter((name) => name === environment).map((name) => webhookUrl(DEPLOYED_HOSTS[name]))

export const verifyPolar = async ({
  environment,
  values,
}: {
  readonly environment: PolarEnvironment
  readonly values: Readonly<Record<string, string | undefined>>
}): Promise<string> => {
  const source = { file: `.env.${environment}`, server: POLAR_SERVER_BY_ENVIRONMENT[environment] }
  const settings = readSettings({ source, values })
  const { discounts, endpoints, organizations, products } = await readPolar({ settings, source })
  const webhookUrls = ownWebhookUrls(environment)

  const problems = [
    ...organizationProblems(organizations),
    ...embedProblems({ environment, organizations }),
    ...LICENSE_TIERS.flatMap((tier) => productProblems({ products, settings, tier })),
    ...regionalProblems({ discounts, settings }),
    ...webhookUrls.flatMap((url) =>
      ownWebhookProblems({ context: { endpoints, file: source.file, secret: settings.POLAR_WEBHOOK_SECRET }, url }),
    ),
    ...foreignWebhookProblems({ endpoints, server: source.server }),
  ]

  if (problems.length > 0) {
    throw new Error([`Polar ${source.server} does not match the code for ${environment}:`, ...problems].join("\n"))
  }

  const checked = [
    "checkout localization, tax behaviour and the hosts that embed the checkout",
    `${String(LICENSE_TIERS.length)} products with their prices, licence keys and consent field`,
    "the regional discounts",
    ...webhookUrls.map((url) => `the webhook at ${url}`),
  ]

  return `Polar ${source.server} matches the code for ${environment}: ${checked.join("; ")}.`
}
