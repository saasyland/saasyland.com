import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"
import * as zod from "zod"

import {
  DISPLAYED_KEY_CHARACTERS,
  POLAR_CUSTOMER_PORTAL_PATH,
  type PolarCatalogue,
  polarCustomer,
  polarDiscount,
  polarLicenseKey,
  polarLicenseKeyGrant,
  polarOrder,
  polarRefund,
} from "~/src/platform/testing/lib/polar"
import {
  POLAR_CHECKOUTS_API,
  POLAR_CHECKOUT_ENDPOINTS,
  polarCheckoutOf,
  resetPolarCheckouts,
  savePolarCheckout,
} from "~/src/platform/testing/mocks/polar-checkouts"
import {
  POLAR_DISCOUNTS_API,
  POLAR_DISCOUNT_ENDPOINTS,
  orderDiscount,
  resetPolarDiscounts,
  seedPolarDiscount,
} from "~/src/platform/testing/mocks/polar-discounts"
import {
  POLAR_DISPUTES_API,
  POLAR_DISPUTE_ENDPOINTS,
  resetPolarDisputes,
  seedPolarDispute,
} from "~/src/platform/testing/mocks/polar-disputes"
import { type Endpoint, found, invalid, notFound, notPermitted, refuse, resourceId, respond } from "~/src/platform/testing/mocks/polar-http"
import { POLAR_INVOICES_API, polarInvoiceEndpoints } from "~/src/platform/testing/mocks/polar-invoices"
import { POLAR_LICENSE_KEYS_API, polarLicenseKeyEndpoints } from "~/src/platform/testing/mocks/polar-license-keys"
import {
  POLAR_PRODUCTS_API,
  POLAR_PRODUCT_ENDPOINTS,
  polarLicenseKeyBenefitOf,
  polarProductOf,
  resetPolarProducts,
  seedPolarLicenseKeyBenefit,
  seedPolarProduct,
} from "~/src/platform/testing/mocks/polar-products"
import {
  benefitGrantsQuerySchema,
  customerIdUpdateSchema,
  customerSessionCreateSchema,
  customerUpdateSchema,
  licenseKeyActivateSchema,
  licenseKeyDeactivateSchema,
  licenseKeyUpdateSchema,
  refundCreateSchema,
} from "~/src/platform/testing/mocks/polar-requests"
import type { ProviderDouble } from "~/src/platform/testing/mocks/providers"

import { polarCheckoutOrigin } from "~/src/integrations/polar/polar.boot"
import { polarCore } from "~/src/integrations/polar/polar.config"
import {
  POLAR_CUSTOMER_SESSION_TOKEN_PARAM,
  POLAR_LICENSE_KEY_STATUS,
  POLAR_ORDER_STATUS,
  POLAR_SCOPE,
  type PolarScope,
} from "~/src/integrations/polar/polar.constants"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { LICENSE_POLAR_CATALOGUE } from "~/src/modules/license/__test__/fixtures/license.polar-catalogue"

import { omit } from "~/src/lib/omit"

const CUSTOMER_SESSION_LIFETIME_MS = 3_600_000

export const POLAR_API = {
  BENEFIT_GRANTS: "/v1/benefit-grants/",
  ...POLAR_CHECKOUTS_API,
  CUSTOMER: "/v1/customers/:id",
  CUSTOMER_SESSIONS: "/v1/customer-sessions/",
  EXTERNAL_CUSTOMER: "/v1/customers/external/:id",
  ...POLAR_DISCOUNTS_API,
  ...POLAR_DISPUTES_API,
  LICENSE_KEY: "/v1/license-keys/:id",
  LICENSE_KEY_ACTIVATION: "/v1/license-keys/activate",
  LICENSE_KEY_DEACTIVATION: "/v1/license-keys/deactivate",
  LICENSE_KEY_ROTATION: "/v1/license-keys/:id/rotate",
  ...POLAR_LICENSE_KEYS_API,
  ORDER: "/v1/orders/:id",
  ...POLAR_INVOICES_API,
  ...POLAR_PRODUCTS_API,
  REFUNDS: "/v1/refunds/",
} as const

const CATALOGUES: readonly PolarCatalogue[] = [LICENSE_POLAR_CATALOGUE]

const orders = new Map<string, models.Order>()
const licenseKeys = new Map<string, models.LicenseKeyWithActivations>()
const activationConditions = new Map<string, models.LicenseKeyActivate["conditions"]>()
const customers = new Map<string, models.CustomerIndividual>()
const licenseKeyGrants = new Map<string, models.BenefitGrantLicenseKeysWebhook>()
const refunds = new Map<string, models.Refund>()
const unreachableLicenseKeys = new Set<string>()
const grantedScopes = new Set<PolarScope>()

export const seedPolarCatalogue = (catalogue: PolarCatalogue): void => {
  for (const product of catalogue.products) {
    seedPolarProduct(product)
  }

  for (const discount of catalogue.discounts ?? []) {
    seedPolarDiscount(polarDiscount({ organizationId: env.POLAR_ORGANIZATION_ID, polarDiscount: discount }))
  }

  for (const benefit of catalogue.licenseKeyBenefits) {
    seedPolarLicenseKeyBenefit(benefit)
  }
}

const resetPolar = (): void => {
  resetPolarProducts()
  resetPolarDiscounts()
  resetPolarCheckouts()
  orders.clear()
  licenseKeys.clear()
  activationConditions.clear()
  customers.clear()
  licenseKeyGrants.clear()
  refunds.clear()
  resetPolarDisputes()
  unreachableLicenseKeys.clear()
  for (const scope of Object.values(POLAR_SCOPE)) {
    grantedScopes.add(scope)
  }

  for (const catalogue of CATALOGUES) {
    seedPolarCatalogue(catalogue)
  }
}

export const setPolarProductPrice = ({ amount, productId }: { readonly amount: number; readonly productId: string }): void => {
  const product = polarProductOf(productId)
  seedPolarProduct({ ...product, price: { ...product.price, amount } })
}

export const revokePolarScope = (scope: PolarScope): void => {
  grantedScopes.delete(scope)
}

const saveCustomer = (customer: models.CustomerIndividual): models.CustomerIndividual => {
  customers.set(customer.id, customer)

  return customer
}

export const polarCustomerOf = (externalId: string): models.CustomerIndividual | undefined =>
  [...customers.values()].find(({ external_id: id }) => id === externalId)

const customerFor = (externalId: string): models.CustomerIndividual =>
  polarCustomerOf(externalId) ?? saveCustomer(polarCustomer({ externalId, organizationId: env.POLAR_ORGANIZATION_ID }))

export const seedPolarCustomer = (externalId: string): models.CustomerIndividual => customerFor(externalId)

export const namePolarCustomer = ({
  email,
  externalId,
  name,
}: {
  readonly email: string
  readonly externalId: string
  readonly name: string
}): models.CustomerIndividual => saveCustomer({ ...customerFor(externalId), email, name })

const customerOf = (order: models.Order): models.CustomerIndividual =>
  found({ id: order.id, kind: "customer of order", value: customers.get(order.customer_id) })

export const polarLicenseKeyOf = (grant: models.BenefitGrantLicenseKeysWebhook): models.LicenseKeyWithActivations => {
  const licenseKeyId = found({ id: grant.id, kind: "license key of grant", value: grant.properties.license_key_id })

  return found({ id: licenseKeyId, kind: "license key", value: licenseKeys.get(licenseKeyId) })
}

export const polarActivationConditions = (activationId: string): models.LicenseKeyActivate["conditions"] =>
  activationConditions.get(activationId)

const saveOrder = (order: models.Order): models.Order => {
  orders.set(order.id, order)

  return order
}

export const createPolarOrder = ({
  externalCustomerId,
  overrides = {},
  productId,
}: {
  readonly externalCustomerId: string
  readonly overrides?: Partial<models.Order>
  readonly productId: string
}): models.Order => {
  const order = polarOrder({
    checkoutId: null,
    customer: customerFor(externalCustomerId),
    metadata: {},
    product: polarProductOf(productId),
    status: POLAR_ORDER_STATUS.PAID,
  })

  return saveOrder({ ...order, ...overrides })
}

export const createGuestPolarOrder = ({
  email,
  name,
  overrides = {},
  productId,
}: {
  readonly email: string
  readonly name: string
  readonly overrides?: Partial<models.Order>
  readonly productId: string
}): models.Order => {
  const customer = saveCustomer({
    ...polarCustomer({ externalId: email, organizationId: env.POLAR_ORGANIZATION_ID }),
    email,
    external_id: null,
    name,
  })

  return saveOrder({
    ...polarOrder({
      checkoutId: null,
      customer,
      metadata: {},
      product: polarProductOf(productId),
      status: POLAR_ORDER_STATUS.PAID,
    }),
    ...overrides,
  })
}

export const setPolarCustomerExternalId = ({
  customerId,
  externalId,
}: {
  readonly customerId: string
  readonly externalId: string
}): void => {
  const customer = found({ id: customerId, kind: "customer", value: customers.get(customerId) })
  if (typeof customer.external_id === "string") {
    throw new TypeError(`Polar keeps the external ID of customer ${customerId} once it is set`)
  }

  if ([...customers.values()].some(({ external_id: id }) => id === externalId)) {
    throw new Error(`Another customer already has the external ID ${externalId}`)
  }

  saveCustomer({ ...customer, external_id: externalId })
}

export const payPolarCheckout = ({
  checkoutId,
  customFieldData = {},
}: {
  readonly checkoutId: string
  readonly customFieldData?: models.Order["custom_field_data"]
}): models.Order => {
  const checkout = polarCheckoutOf(checkoutId)
  const externalCustomerId = found({ id: checkoutId, kind: "external customer of checkout", value: checkout.external_customer_id })
  const catalogueProduct = polarProductOf(found({ id: checkoutId, kind: "product of checkout", value: checkout.product_id }))
  const product = { ...catalogueProduct, price: { ...catalogueProduct.price, amount: checkout.amount } }

  const unticked = (catalogueProduct.requiredCheckboxes ?? []).filter((slug) => customFieldData[slug] !== true)
  if (unticked.length > 0) {
    throw new Error(`Polar refuses to confirm checkout ${checkoutId}: the buyer must tick ${unticked.join(", ")}`)
  }

  savePolarCheckout({ ...checkout, status: "succeeded" })
  const order = polarOrder({
    checkoutId,
    customer: customerFor(externalCustomerId),
    metadata: checkout.metadata,
    product,
    status: POLAR_ORDER_STATUS.PAID,
  })

  return saveOrder({ ...order, ...orderDiscount(checkout), custom_field_data: customFieldData })
}

export const refundPolarOrder = ({ amount, orderId }: { readonly amount: number; readonly orderId: string }): models.Order => {
  const order = found({ id: orderId, kind: "order", value: orders.get(orderId) })
  const refunded = order.refunded_amount + amount

  return saveOrder({
    ...order,
    refundable_amount: order.net_amount - refunded,
    refunded_amount: refunded,
    status: refunded < order.net_amount ? POLAR_ORDER_STATUS.PARTIALLY_REFUNDED : POLAR_ORDER_STATUS.REFUNDED,
  })
}

export const grantPolarLicenseKey = ({
  order,
  productId = found({ id: order.id, kind: "product of order", value: order.product_id }),
}: {
  readonly order: models.Order
  readonly productId?: string
}): models.BenefitGrantLicenseKeysWebhook => {
  const benefit = polarLicenseKeyBenefitOf(productId)
  const customer = customerOf(order)
  const licenseKey = polarLicenseKey({ benefit, customer })
  licenseKeys.set(licenseKey.id, licenseKey)
  const grant = polarLicenseKeyGrant({ benefit, customer, licenseKey, orderId: order.id })
  licenseKeyGrants.set(order.id, grant)

  return grant
}

export const polarLicenseKeyGrantOf = (orderId: string): models.BenefitGrantLicenseKeysWebhook =>
  found({ id: orderId, kind: "licence-key grant of order", value: licenseKeyGrants.get(orderId) })

export const polarOrderOf = (orderId: string): models.Order => found({ id: orderId, kind: "order", value: orders.get(orderId) })

export const createPolarDispute = ({
  fields = {},
  orderId,
  status,
}: {
  readonly fields?: Partial<models.Dispute>
  readonly orderId: string
  readonly status: models.DisputeStatus
}): models.Dispute => {
  const order = polarOrderOf(orderId)

  return seedPolarDispute({ customer: customerOf(order), fields, order, status })
}

export const cutOffPolarLicenseKey = (key: string): void => {
  const licenseKey = found({ id: key, kind: "license key", value: [...licenseKeys.values()].find((candidate) => candidate.key === key) })
  unreachableLicenseKeys.add(licenseKey.id)
}

export const seedPolarLicenseKey = ({
  activations,
  externalCustomerId,
  key,
  licenseKeyId,
  productId,
}: {
  readonly activations: readonly {
    readonly createdAt: string
    readonly id: string
    readonly label: string
    readonly meta?: models.LicenseKeyActivationBase["meta"]
  }[]
  readonly externalCustomerId: string
  readonly key: string
  readonly licenseKeyId: string
  readonly productId: string
}): void => {
  const licenseKey = polarLicenseKey({
    activations: activations.map(({ createdAt, id, label, meta = {} }) => ({
      created_at: createdAt,
      id,
      label,
      license_key_id: licenseKeyId,
      meta,
      modified_at: null,
    })),
    benefit: polarLicenseKeyBenefitOf(productId),
    customer: customerFor(externalCustomerId),
    id: licenseKeyId,
    key,
  })
  licenseKeys.set(licenseKeyId, licenseKey)
}

export const revokePolarLicenseKey = (grant: models.BenefitGrantLicenseKeysWebhook): models.BenefitGrantLicenseKeysWebhook => {
  const licenseKey = polarLicenseKeyOf(grant)
  licenseKeys.set(licenseKey.id, { ...licenseKey, status: POLAR_LICENSE_KEY_STATUS.REVOKED })

  return { ...grant, is_granted: false, is_revoked: true, revoked_at: new Date().toISOString() }
}

const addActivation = ({
  licenseKey,
  pick: { label, meta },
}: {
  readonly licenseKey: models.LicenseKeyWithActivations
  readonly pick: Pick<models.LicenseKeyActivationBase, "label" | "meta">
}): models.LicenseKeyActivationBase => {
  const activation = {
    created_at: new Date().toISOString(),
    id: crypto.randomUUID(),
    label,
    license_key_id: licenseKey.id,
    meta,
    modified_at: null,
  }
  licenseKeys.set(licenseKey.id, { ...licenseKey, activations: [...licenseKey.activations, activation] })

  return activation
}

export const activatePolarLicenseKey = ({
  grant,
  label,
  meta = {},
}: {
  readonly grant: models.BenefitGrantLicenseKeysWebhook
  readonly label: string
  readonly meta?: models.LicenseKeyActivationBase["meta"]
}): models.LicenseKeyActivationBase => addActivation({ licenseKey: polarLicenseKeyOf(grant), pick: { label, meta } })

const MAX_REFUNDS_PAGE_SIZE = 100

const createCustomerSession = async (request: Request) => {
  const body = customerSessionCreateSchema.safeParse(await request.json())
  if (!body.success) {
    return invalid({ issues: zod.prettifyError(body.error), location: "body" })
  }

  const customer = [...customers.values()].find(({ external_id: id }) => id === body.data.external_customer_id)
  if (customer === undefined) {
    return invalid({ issues: "Customer does not exist.", location: "body.external_customer_id" })
  }

  const createdAt = new Date()
  const token = `polar_cst_${crypto.randomUUID().replaceAll("-", "")}`
  const portal = new URL(POLAR_CUSTOMER_PORTAL_PATH, polarCheckoutOrigin(env.POLAR_SERVER))
  portal.searchParams.set(POLAR_CUSTOMER_SESSION_TOKEN_PARAM, token)

  return respond({
    body: {
      created_at: createdAt.toISOString(),
      customer,
      customer_id: customer.id,
      customer_portal_url: portal.toString(),
      expires_at: new Date(createdAt.getTime() + CUSTOMER_SESSION_LIFETIME_MS).toISOString(),
      id: crypto.randomUUID(),
      modified_at: null,
      return_url: body.data.return_url ?? null,
      token,
    } satisfies models.CustomerSession,
    status: HTTP_STATUS.CREATED,
  })
}

const activateLicenseKey = async (request: Request) => {
  const body = licenseKeyActivateSchema.safeParse(await request.json())
  if (!body.success) {
    return invalid({ issues: zod.prettifyError(body.error), location: "body" })
  }

  const licenseKey = [...licenseKeys.values()].find(({ key }) => key === body.data.key)
  if (licenseKey === undefined) {
    return notFound()
  }

  const { activations, ...granted } = licenseKey
  if (granted.status !== POLAR_LICENSE_KEY_STATUS.GRANTED) {
    return notPermitted("License key is no longer active.")
  }

  if (granted.limit_activations !== null && activations.length >= granted.limit_activations) {
    return notPermitted("License key activation limit already reached")
  }

  const activation = addActivation({ licenseKey, pick: { label: body.data.label, meta: body.data.meta ?? {} } })
  activationConditions.set(activation.id, body.data.conditions)

  return respond({
    body: {
      ...activation,
      license_key: { ...granted, status: POLAR_LICENSE_KEY_STATUS.GRANTED },
    } satisfies models.LicenseKeyActivationCreated,
    status: HTTP_STATUS.OK,
  })
}

const deactivateLicenseKey = async (request: Request) => {
  const body = licenseKeyDeactivateSchema.safeParse(await request.json())
  if (!body.success) {
    return invalid({ issues: zod.prettifyError(body.error), location: "body" })
  }

  const licenseKey = [...licenseKeys.values()].find(({ key }) => key === body.data.key)
  if (licenseKey?.activations.some(({ id }) => id === body.data.activation_id) !== true) {
    return notFound()
  }

  licenseKeys.set(licenseKey.id, { ...licenseKey, activations: licenseKey.activations.filter(({ id }) => id !== body.data.activation_id) })

  return respond({ status: HTTP_STATUS.NO_CONTENT })
}

const updateLicenseKey = async (request: Request, match: URLPatternResult) => {
  const licenseKeyId = resourceId(match)

  const body = licenseKeyUpdateSchema.safeParse(await request.json())
  if (!body.success) {
    return invalid({ issues: zod.prettifyError(body.error), location: "body" })
  }

  const licenseKey = licenseKeys.get(licenseKeyId)
  if (licenseKey === undefined) {
    return notFound()
  }

  const updated = {
    ...licenseKey,
    ...(body.data.limit_activations === undefined ? {} : { limit_activations: body.data.limit_activations }),
    ...(body.data.status === undefined ? {} : { status: body.data.status }),
  }
  licenseKeys.set(licenseKeyId, updated)

  return respond({ body: omit({ keys: ["activations"], object: updated }) satisfies models.LicenseKeyRead, status: HTTP_STATUS.OK })
}

const updateExternalCustomer = async (request: Request, match: URLPatternResult) => {
  const body = customerUpdateSchema.safeParse(await request.json())
  if (!body.success) {
    return invalid({ issues: zod.prettifyError(body.error), location: "body" })
  }

  const customer = polarCustomerOf(resourceId(match))
  if (customer === undefined) {
    return notFound()
  }

  return respond({
    body: saveCustomer({ ...customer, ...(body.data.email === undefined ? {} : { email: body.data.email }) }),
    status: HTTP_STATUS.OK,
  })
}

const createRefund = async (request: Request) => {
  const body = refundCreateSchema.safeParse(await request.json())
  if (!body.success) {
    return invalid({ issues: zod.prettifyError(body.error), location: "body" })
  }

  const { amount, metadata = {}, order_id: orderId, reason } = body.data

  const order = orders.get(orderId)
  if (order === undefined) {
    return notFound()
  }

  if (amount > order.refundable_amount) {
    return invalid({ issues: `the order ${orderId} has ${String(order.refundable_amount)} left to refund`, location: "body" })
  }

  const refund = { ...polarRefund({ order: refundPolarOrder({ amount, orderId }), pick: { amount, reason } }), metadata }
  refunds.set(refund.id, refund)

  return respond({ body: refund, status: HTTP_STATUS.CREATED })
}

const refundsQuerySchema = zod.strictObject({
  limit: zod.coerce.number().int().min(1).max(MAX_REFUNDS_PAGE_SIZE),
  order_id: zod.string().min(1),
  page: zod.coerce.number().int().min(1),
  sorting: zod.string().optional(),
})

const listRefunds = (request: Request) => {
  const query = refundsQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams))
  if (!query.success) {
    return invalid({ issues: zod.prettifyError(query.error), location: "query" })
  }

  const { limit, order_id: orderId, page } = query.data
  const items = [...refunds.values()].filter((refund) => refund.order_id === orderId)

  return respond({
    body: {
      items: items.slice((page - 1) * limit, page * limit),
      pagination: { max_page: Math.max(1, Math.ceil(items.length / limit)), total_count: items.length },
    } satisfies models.ListResourceRefund,
    status: HTTP_STATUS.OK,
  })
}

const updateCustomer = async (request: Request, match: URLPatternResult) => {
  const body = customerIdUpdateSchema.safeParse(await request.json())
  if (!body.success) {
    return invalid({ issues: zod.prettifyError(body.error), location: "body" })
  }

  const customer = customers.get(resourceId(match))
  if (customer === undefined) {
    return notFound()
  }

  const { external_id: externalId } = body.data
  if (typeof customer.external_id === "string" && customer.external_id !== externalId) {
    return invalid({ issues: "Customer external ID cannot be updated.", location: "body.external_id" })
  }

  if ([...customers.values()].some(({ external_id: taken, id }) => taken === externalId && id !== customer.id)) {
    return invalid({ issues: "A customer with this external ID already exists.", location: "body.external_id" })
  }

  return respond({ body: saveCustomer({ ...customer, external_id: externalId }), status: HTTP_STATUS.OK })
}

const listBenefitGrants = (request: Request) => {
  const query = benefitGrantsQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams))
  if (!query.success) {
    return invalid({ issues: zod.prettifyError(query.error), location: "query" })
  }

  const { customer_id: customerId, limit, page } = query.data
  const items = [...licenseKeyGrants.values()]
    .filter((grant) => grant.customer_id === customerId && grant.is_granted)
    .toSorted((first, second) => second.created_at.localeCompare(first.created_at))

  return respond({
    body: {
      items: items.slice((page - 1) * limit, page * limit),
      pagination: { max_page: Math.max(1, Math.ceil(items.length / limit)), total_count: items.length },
    },
    status: HTTP_STATUS.OK,
  })
}

const ROTATABLE_LICENSE_KEY_STATUSES: ReadonlySet<string> = new Set([POLAR_LICENSE_KEY_STATUS.GRANTED, POLAR_LICENSE_KEY_STATUS.DISABLED])

const rotateLicenseKey = (_request: Request, match: URLPatternResult) => {
  const licenseKey = licenseKeys.get(resourceId(match))
  if (licenseKey === undefined) {
    return notFound()
  }

  if (!ROTATABLE_LICENSE_KEY_STATUSES.has(licenseKey.status)) {
    return refuse({
      body: { detail: "License key cannot be rotated" },
      reason: `the license key ${licenseKey.id} is ${licenseKey.status}`,
      status: HTTP_STATUS.BAD_REQUEST,
    })
  }

  const key = `${licenseKey.key.slice(0, licenseKey.key.indexOf("-") + 1)}${crypto.randomUUID().toUpperCase()}`
  const rotated = { ...licenseKey, display_key: `****-${key.slice(-DISPLAYED_KEY_CHARACTERS)}`, key, modified_at: new Date().toISOString() }
  licenseKeys.set(rotated.id, rotated)

  return respond({ body: omit({ keys: ["activations"], object: rotated }), status: HTTP_STATUS.OK })
}

const readLicenseKey = (_request: Request, match: URLPatternResult): Response => {
  const licenseKey = licenseKeys.get(resourceId(match))
  if (licenseKey === undefined) {
    return notFound()
  }

  return respond({ body: licenseKey, status: HTTP_STATUS.OK })
}

const readOrder = (_request: Request, match: URLPatternResult): Response => {
  const order = orders.get(resourceId(match))
  if (order === undefined) {
    return notFound()
  }

  return respond({ body: { ...order, customer: customerOf(order) }, status: HTTP_STATUS.OK })
}

const ENDPOINTS: readonly Endpoint[] = [
  {
    method: "GET",
    pattern: new URLPattern({ pathname: POLAR_API.BENEFIT_GRANTS }),
    respond: listBenefitGrants,
    scope: POLAR_SCOPE.BENEFITS,
  },
  {
    method: "PATCH",
    pattern: new URLPattern({ pathname: POLAR_API.CUSTOMER }),
    respond: updateCustomer,
    scope: POLAR_SCOPE.CUSTOMERS_WRITE,
  },
  {
    method: "POST",
    pattern: new URLPattern({ pathname: POLAR_API.CUSTOMER_SESSIONS }),
    respond: createCustomerSession,
    scope: POLAR_SCOPE.CUSTOMER_SESSIONS,
  },
  {
    method: "PATCH",
    pattern: new URLPattern({ pathname: POLAR_API.EXTERNAL_CUSTOMER }),
    respond: updateExternalCustomer,
    scope: POLAR_SCOPE.CUSTOMERS_WRITE,
  },
  {
    method: "POST",
    pattern: new URLPattern({ pathname: POLAR_API.LICENSE_KEY_ACTIVATION }),
    respond: activateLicenseKey,
    scope: POLAR_SCOPE.LICENSE_KEYS,
  },
  {
    method: "POST",
    pattern: new URLPattern({ pathname: POLAR_API.LICENSE_KEY_DEACTIVATION }),
    respond: deactivateLicenseKey,
    scope: POLAR_SCOPE.LICENSE_KEYS,
  },
  { method: "GET", pattern: new URLPattern({ pathname: POLAR_API.LICENSE_KEY }), respond: readLicenseKey, scope: POLAR_SCOPE.LICENSE_KEYS },
  {
    method: "POST",
    pattern: new URLPattern({ pathname: POLAR_API.LICENSE_KEY_ROTATION }),
    respond: rotateLicenseKey,
    scope: POLAR_SCOPE.LICENSE_KEYS,
  },
  {
    method: "PATCH",
    pattern: new URLPattern({ pathname: POLAR_API.LICENSE_KEY }),
    respond: updateLicenseKey,
    scope: POLAR_SCOPE.LICENSE_KEYS,
  },
  { method: "GET", pattern: new URLPattern({ pathname: POLAR_API.ORDER }), respond: readOrder, scope: POLAR_SCOPE.ORDERS },
  ...polarInvoiceEndpoints(orders),
  ...polarLicenseKeyEndpoints(licenseKeys),
  { method: "POST", pattern: new URLPattern({ pathname: POLAR_API.REFUNDS }), respond: createRefund, scope: POLAR_SCOPE.REFUNDS_WRITE },
  { method: "GET", pattern: new URLPattern({ pathname: POLAR_API.REFUNDS }), respond: listRefunds, scope: POLAR_SCOPE.REFUNDS_WRITE },
  ...POLAR_CHECKOUT_ENDPOINTS,
  ...POLAR_PRODUCT_ENDPOINTS,
  ...POLAR_DISCOUNT_ENDPOINTS,
  ...POLAR_DISPUTE_ENDPOINTS,
]

const isCutOff = (request: Request): boolean => {
  const match = new URLPattern({ pathname: POLAR_API.LICENSE_KEY }).exec(request.url)

  return match !== null && unreachableLicenseKeys.has(resourceId(match))
}

const route = (request: Request) => {
  if (isCutOff(request)) {
    throw new TypeError(`fetch failed: the test double cut ${request.url} off`)
  }

  for (const endpoint of ENDPOINTS) {
    const match = endpoint.pattern.exec(request.url)
    if (endpoint.method === request.method && match !== null && !grantedScopes.has(endpoint.scope)) {
      return refuse({
        body: { error: "insufficient_scope" },
        reason: `the token lacks the ${endpoint.scope} scope`,
        status: HTTP_STATUS.FORBIDDEN,
      })
    }

    if (endpoint.method === request.method && match !== null) {
      return endpoint.respond(request, match)
    }
  }

  const { pathname } = new URL(request.url)

  return refuse({
    body: { detail: "Not Found" },
    reason: `the test double does not serve ${request.method} ${pathname}`,
    status: HTTP_STATUS.NOT_FOUND,
  })
}

export const polarApi = {
  origin: new URL(polarCore.buildRequest("GET", "/")[0]).origin,
  reset: resetPolar,

  respond: (request: Request) =>
    Promise.try(() => {
      if (request.headers.get("Authorization") !== `Bearer ${env.POLAR_ACCESS_TOKEN}`) {
        return refuse({
          body: { detail: "Missing or invalid access token", error: "Unauthorized" } satisfies models.Unauthorized,
          reason: "the request does not carry POLAR_ACCESS_TOKEN",
          status: HTTP_STATUS.UNAUTHORIZED,
        })
      }

      return route(request)
    }),
}

export const POLAR_PROVIDER_DOUBLES = [polarApi] as const satisfies readonly ProviderDouble[]
