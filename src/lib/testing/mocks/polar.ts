import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"

import { polarCheckoutOrigin } from "~/src/integrations/polar/polar.boot"
import { polarCore } from "~/src/integrations/polar/polar.config"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import type { Polar } from "~/src/integrations/polar/polar.types"

import { HTTP } from "~/src/modules/_core/constants/http"
import { TESTING } from "~/src/modules/_core/constants/testing"
import type { Testing } from "~/src/modules/_core/types/testing"
import { polarDoubleZodSchemas } from "~/src/modules/_core/zod/polar-double"
import { LICENSE_POLAR_CATALOGUE } from "~/src/modules/license/__test__/fixtures/license.polar-catalogue"
import type { Order } from "~/src/modules/order/order.types"
import type { User } from "~/src/modules/user/user.types"

import { omit } from "~/src/lib/collections/omit"
import { polarCustomer, polarDiscount, polarLicenseKey, polarLicenseKeyGrant, polarOrder, polarRefund } from "~/src/lib/testing/lib/polar"
import {
  POLAR_CHECKOUTS_API,
  POLAR_CHECKOUT_ENDPOINTS,
  polarCheckoutOf,
  resetPolarCheckouts,
  savePolarCheckout,
} from "~/src/lib/testing/mocks/polar-checkouts"
import {
  POLAR_DISCOUNTS_API,
  POLAR_DISCOUNT_ENDPOINTS,
  orderDiscount,
  resetPolarDiscounts,
  seedPolarDiscount,
} from "~/src/lib/testing/mocks/polar-discounts"
import { POLAR_DISPUTES_API, POLAR_DISPUTE_ENDPOINTS, resetPolarDisputes, seedPolarDispute } from "~/src/lib/testing/mocks/polar-disputes"
import {
  invalid,
  missing,
  notFound,
  notPermitted,
  readsBody,
  readsQuery,
  resourceId,
  respond,
  respondPage,
} from "~/src/lib/testing/mocks/polar-http"
import { POLAR_INVOICES_API, polarInvoiceEndpoints } from "~/src/lib/testing/mocks/polar-invoices"
import { POLAR_LICENSE_KEYS_API, polarLicenseKeyEndpoints } from "~/src/lib/testing/mocks/polar-license-keys"
import {
  POLAR_PRODUCTS_API,
  POLAR_PRODUCT_ENDPOINTS,
  polarLicenseKeyBenefitOf,
  polarProductOf,
  resetPolarProducts,
  seedPolarLicenseKeyBenefit,
  seedPolarProduct,
} from "~/src/lib/testing/mocks/polar-products"
import { refuse } from "~/src/lib/testing/mocks/provider-response"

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

const CATALOGUES: readonly Testing["polarCatalogue"][] = [LICENSE_POLAR_CATALOGUE]

const orders = new Map<string, models.Order>()
const licenseKeys = new Map<string, models.LicenseKeyWithActivations>()
const activationConditions = new Map<string, models.LicenseKeyActivate["conditions"]>()
const customers = new Map<string, models.CustomerIndividual>()
const licenseKeyGrants = new Map<string, models.BenefitGrantLicenseKeysWebhook>()
const refunds = new Map<string, models.Refund>()
const unreachableLicenseKeys = new Set<string>()
const grantedScopes = new Set<Polar["scope"]>()

export const seedPolarCatalogue = (catalogue: Testing["polarCatalogue"]): void => {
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
  for (const scope of Object.values(POLAR.SCOPE)) {
    grantedScopes.add(scope)
  }

  for (const catalogue of CATALOGUES) {
    seedPolarCatalogue(catalogue)
  }
}

export const setPolarProductPrice = ({
  amount,
  productId,
}: {
  readonly amount: number
  readonly productId: models.Product["id"]
}): void => {
  const product = polarProductOf(productId)
  seedPolarProduct({ ...product, price: { ...product.price, amount } })
}

export const revokePolarScope = (scope: Polar["scope"]): void => {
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
}: Pick<User["select"], "email" | "name"> & { readonly externalId: string }): models.CustomerIndividual =>
  saveCustomer({ ...customerFor(externalId), email, name })

const customerOf = (order: models.Order): models.CustomerIndividual =>
  customers.get(order.customer_id) ?? missing({ id: order.id, kind: "customer of order" })

export const polarLicenseKeyOf = (grant: models.BenefitGrantLicenseKeysWebhook): models.LicenseKeyWithActivations => {
  const licenseKeyId = grant.properties.license_key_id ?? missing({ id: grant.id, kind: "license key of grant" })

  return licenseKeys.get(licenseKeyId) ?? missing({ id: licenseKeyId, kind: "license key" })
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
  readonly productId: models.Product["id"]
}): models.Order => {
  const order = polarOrder({
    checkoutId: null,
    customer: customerFor(externalCustomerId),
    metadata: {},
    product: polarProductOf(productId),
    status: POLAR.ORDER_STATUS.PAID,
  })

  return saveOrder({ ...order, ...overrides })
}

export const createGuestPolarOrder = ({
  email,
  name,
  overrides = {},
  productId,
}: Pick<User["select"], "email" | "name"> & {
  readonly overrides?: Partial<models.Order>
  readonly productId: models.Product["id"]
}): models.Order => {
  const customer = saveCustomer({
    ...polarCustomer({ externalId: email, organizationId: env.POLAR_ORGANIZATION_ID }),
    email,
    external_id: null,
    name,
  })

  return saveOrder({
    ...polarOrder({ checkoutId: null, customer, metadata: {}, product: polarProductOf(productId), status: POLAR.ORDER_STATUS.PAID }),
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
  const customer = customers.get(customerId) ?? missing({ id: customerId, kind: "customer" })
  if (customer.external_id) {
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
  const externalCustomerId = checkout.external_customer_id ?? missing({ id: checkoutId, kind: "external customer of checkout" })
  const catalogueProduct = polarProductOf(checkout.product_id ?? missing({ id: checkoutId, kind: "product of checkout" }))
  const product = { ...catalogueProduct, price: { ...catalogueProduct.price, amount: checkout.amount } }

  const unticked = (catalogueProduct.requiredCheckboxes ?? []).filter((slug) => customFieldData[slug] !== true)

  const [firstUnticked] = unticked
  if (firstUnticked) {
    throw new Error(`Polar refuses to confirm checkout ${checkoutId}: the buyer must tick ${unticked.join(", ")}`)
  }

  savePolarCheckout({ ...checkout, status: "succeeded" })
  const order = polarOrder({
    checkoutId,
    customer: customerFor(externalCustomerId),
    metadata: checkout.metadata,
    product,
    status: POLAR.ORDER_STATUS.PAID,
  })

  return saveOrder({ ...order, ...orderDiscount(checkout), custom_field_data: customFieldData })
}

export const refundPolarOrder = ({
  amount,
  orderId,
}: {
  readonly amount: number
  readonly orderId: Order["select"]["id"]
}): models.Order => {
  const order = orders.get(orderId) ?? missing({ id: orderId, kind: "order" })
  const refunded = order.refunded_amount + amount

  return saveOrder({
    ...order,
    refundable_amount: order.net_amount - refunded,
    refunded_amount: refunded,
    status: refunded < order.net_amount ? POLAR.ORDER_STATUS.PARTIALLY_REFUNDED : POLAR.ORDER_STATUS.REFUNDED,
  })
}

export const grantPolarLicenseKey = ({
  order,
  productId = order.product_id ?? missing({ id: order.id, kind: "product of order" }),
}: {
  readonly order: models.Order
  readonly productId?: models.Product["id"]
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
  licenseKeyGrants.get(orderId) ?? missing({ id: orderId, kind: "licence-key grant of order" })

export const polarOrderOf = (orderId: string): models.Order => orders.get(orderId) ?? missing({ id: orderId, kind: "order" })

export const createPolarDispute = ({
  fields = {},
  orderId,
  status,
}: {
  readonly fields?: Partial<models.Dispute>
  readonly orderId: Order["select"]["id"]
  readonly status: models.DisputeStatus
}): models.Dispute => {
  const order = polarOrderOf(orderId)

  return seedPolarDispute({ customer: customerOf(order), fields, order, status })
}

export const cutOffPolarLicenseKey = (key: string): void => {
  const licenseKey = [...licenseKeys.values()].find((candidate) => candidate.key === key) ?? missing({ id: key, kind: "license key" })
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
  readonly productId: models.Product["id"]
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
  licenseKeys.set(licenseKey.id, { ...licenseKey, status: POLAR.LICENSE_KEY_STATUS.REVOKED })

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

const createCustomerSession = readsBody({
  answer: ({ data }) => {
    const customer = [...customers.values()].find(({ external_id: id }) => id === data.external_customer_id)
    if (customer) {
      const createdAt = new Date()
      const token = `polar_cst_${crypto.randomUUID().replaceAll("-", "")}`
      const portal = new URL(TESTING.POLAR_CUSTOMER_PORTAL_PATH, polarCheckoutOrigin(env.POLAR_SERVER))
      portal.searchParams.set(POLAR.CUSTOMER_SESSION_TOKEN_PARAM, token)

      return respond({
        body: {
          created_at: createdAt.toISOString(),
          customer,
          customer_id: customer.id,
          customer_portal_url: portal.toString(),
          expires_at: new Date(createdAt.getTime() + CUSTOMER_SESSION_LIFETIME_MS).toISOString(),
          id: crypto.randomUUID(),
          modified_at: null,
          return_url: data.return_url ?? null,
          token,
        } satisfies models.CustomerSession,
        status: HTTP.STATUS.CREATED,
      })
    }

    return invalid({ issues: "Customer does not exist.", location: "body.external_customer_id" })
  },

  schema: polarDoubleZodSchemas.customerSessionCreate,
})

const activateLicenseKey = readsBody({
  answer: ({ data }) => {
    const licenseKey = [...licenseKeys.values()].find(({ key }) => key === data.key)
    if (!licenseKey) {
      return notFound()
    }

    const { activations, ...granted } = licenseKey
    if (granted.status !== POLAR.LICENSE_KEY_STATUS.GRANTED) {
      return notPermitted("License key is no longer active.")
    }

    if (activations.length >= (granted.limit_activations ?? Infinity)) {
      return notPermitted("License key activation limit already reached")
    }

    const activation = addActivation({ licenseKey, pick: { label: data.label, meta: data.meta ?? {} } })
    activationConditions.set(activation.id, data.conditions)

    return respond({
      body: {
        ...activation,
        license_key: { ...granted, status: POLAR.LICENSE_KEY_STATUS.GRANTED },
      } satisfies models.LicenseKeyActivationCreated,
      status: HTTP.STATUS.OK,
    })
  },

  schema: polarDoubleZodSchemas.licenseKeyActivate,
})

const deactivateLicenseKey = readsBody({
  answer: ({ data }) => {
    const licenseKey = [...licenseKeys.values()].find(({ key }) => key === data.key)
    if (licenseKey?.activations.some(({ id }) => id === data.activation_id) === true) {
      licenseKeys.set(licenseKey.id, { ...licenseKey, activations: licenseKey.activations.filter(({ id }) => id !== data.activation_id) })

      return new Response(undefined, { status: HTTP.STATUS.NO_CONTENT })
    }

    return notFound()
  },

  schema: polarDoubleZodSchemas.licenseKeyDeactivate,
})

const updateLicenseKey = readsBody({
  answer: ({ data, match }) => {
    const licenseKeyId = resourceId(match)

    const licenseKey = licenseKeys.get(licenseKeyId)
    if (licenseKey) {
      const updated = { ...licenseKey, ...data }
      licenseKeys.set(licenseKeyId, updated)

      return respond({ body: omit({ keys: ["activations"], object: updated }) satisfies models.LicenseKeyRead, status: HTTP.STATUS.OK })
    }

    return notFound()
  },

  schema: polarDoubleZodSchemas.licenseKeyUpdate,
})

const updateExternalCustomer = readsBody({
  answer: ({ data, match }) => {
    const customer = polarCustomerOf(resourceId(match))
    if (customer) {
      return respond({ body: saveCustomer({ ...customer, ...data }), status: HTTP.STATUS.OK })
    }

    return notFound()
  },

  schema: polarDoubleZodSchemas.customerUpdate,
})

const createRefund = readsBody({
  answer: ({ data: { amount, metadata = {}, order_id: orderId, reason } }) => {
    const order = orders.get(orderId)
    if (!order) {
      return notFound()
    }

    if (amount > order.refundable_amount) {
      return invalid({ issues: `the order ${orderId} has ${order.refundable_amount} left to refund`, location: "body" })
    }

    const refund = { ...polarRefund({ order: refundPolarOrder({ amount, orderId }), pick: { amount, reason } }), metadata }
    refunds.set(refund.id, refund)

    return respond({ body: refund, status: HTTP.STATUS.CREATED })
  },

  schema: polarDoubleZodSchemas.refundCreate,
})

const listRefunds = readsQuery({
  answer: ({ data: { limit, order_id: orderId, page } }) => {
    const items = [...refunds.values()].filter((refund) => refund.order_id === orderId)

    return respondPage({ items, limit, page })
  },

  schema: polarDoubleZodSchemas.refundsQuery,
})

const updateCustomer = readsBody({
  answer: ({ data: { external_id: externalId }, match }) => {
    const customer = customers.get(resourceId(match))
    if (!customer) {
      return notFound()
    }

    if (customer.external_id && customer.external_id !== externalId) {
      return invalid({ issues: "Customer external ID cannot be updated.", location: "body.external_id" })
    }

    if ([...customers.values()].some(({ external_id: taken, id }) => taken === externalId && id !== customer.id)) {
      return invalid({ issues: "A customer with this external ID already exists.", location: "body.external_id" })
    }

    return respond({ body: saveCustomer({ ...customer, external_id: externalId }), status: HTTP.STATUS.OK })
  },

  schema: polarDoubleZodSchemas.customerIdUpdate,
})

const listBenefitGrants = readsQuery({
  answer: ({ data: { customer_id: customerId, limit, page } }) => {
    const items = [...licenseKeyGrants.values()]
      .filter((grant) => grant.customer_id === customerId && grant.is_granted)
      .toSorted((first, second) => second.created_at.localeCompare(first.created_at))

    return respondPage({ items, limit, page })
  },

  schema: polarDoubleZodSchemas.benefitGrantsQuery,
})

const ROTATABLE_LICENSE_KEY_STATUSES: ReadonlySet<string> = new Set([POLAR.LICENSE_KEY_STATUS.GRANTED, POLAR.LICENSE_KEY_STATUS.DISABLED])

const rotateLicenseKey = ({ match }: Testing["endpointCall"]) => {
  const licenseKey = licenseKeys.get(resourceId(match))
  if (!licenseKey) {
    return Promise.resolve(notFound())
  }

  if (ROTATABLE_LICENSE_KEY_STATUSES.has(licenseKey.status)) {
    const key = `${licenseKey.key.slice(0, licenseKey.key.indexOf("-") + 1)}${crypto.randomUUID().toUpperCase()}`
    const rotated = {
      ...licenseKey,
      display_key: `****-${key.slice(-TESTING.DISPLAYED_KEY_CHARACTERS)}`,
      key,
      modified_at: new Date().toISOString(),
    }
    licenseKeys.set(rotated.id, rotated)

    return Promise.resolve(respond({ body: omit({ keys: ["activations"], object: rotated }), status: HTTP.STATUS.OK }))
  }

  return Promise.resolve(
    refuse({
      body: { detail: "License key cannot be rotated" },
      reason: `the license key ${licenseKey.id} is ${licenseKey.status}`,
      status: HTTP.STATUS.BAD_REQUEST,
    }),
  )
}

const readLicenseKey = ({ match }: Testing["endpointCall"]): Promise<Response> => {
  const licenseKey = licenseKeys.get(resourceId(match))
  if (licenseKey) {
    return Promise.resolve(respond({ body: licenseKey, status: HTTP.STATUS.OK }))
  }

  return Promise.resolve(notFound())
}

const readOrder = ({ match }: Testing["endpointCall"]): Promise<Response> => {
  const order = orders.get(resourceId(match))
  if (order) {
    return Promise.resolve(respond({ body: { ...order, customer: customerOf(order) }, status: HTTP.STATUS.OK }))
  }

  return Promise.resolve(notFound())
}

const ENDPOINTS: readonly Testing["endpoint"][] = [
  {
    method: HTTP.METHOD.GET,
    pattern: new URLPattern({ pathname: POLAR_API.BENEFIT_GRANTS }),
    respond: listBenefitGrants,
    scope: POLAR.SCOPE.BENEFITS,
  },
  {
    method: HTTP.METHOD.PATCH,
    pattern: new URLPattern({ pathname: POLAR_API.CUSTOMER }),
    respond: updateCustomer,
    scope: POLAR.SCOPE.CUSTOMERS_WRITE,
  },
  {
    method: HTTP.METHOD.POST,
    pattern: new URLPattern({ pathname: POLAR_API.CUSTOMER_SESSIONS }),
    respond: createCustomerSession,
    scope: POLAR.SCOPE.CUSTOMER_SESSIONS,
  },
  {
    method: HTTP.METHOD.PATCH,
    pattern: new URLPattern({ pathname: POLAR_API.EXTERNAL_CUSTOMER }),
    respond: updateExternalCustomer,
    scope: POLAR.SCOPE.CUSTOMERS_WRITE,
  },
  {
    method: HTTP.METHOD.POST,
    pattern: new URLPattern({ pathname: POLAR_API.LICENSE_KEY_ACTIVATION }),
    respond: activateLicenseKey,
    scope: POLAR.SCOPE.LICENSE_KEYS,
  },
  {
    method: HTTP.METHOD.POST,
    pattern: new URLPattern({ pathname: POLAR_API.LICENSE_KEY_DEACTIVATION }),
    respond: deactivateLicenseKey,
    scope: POLAR.SCOPE.LICENSE_KEYS,
  },
  {
    method: HTTP.METHOD.GET,
    pattern: new URLPattern({ pathname: POLAR_API.LICENSE_KEY }),
    respond: readLicenseKey,
    scope: POLAR.SCOPE.LICENSE_KEYS,
  },
  {
    method: HTTP.METHOD.POST,
    pattern: new URLPattern({ pathname: POLAR_API.LICENSE_KEY_ROTATION }),
    respond: rotateLicenseKey,
    scope: POLAR.SCOPE.LICENSE_KEYS,
  },
  {
    method: HTTP.METHOD.PATCH,
    pattern: new URLPattern({ pathname: POLAR_API.LICENSE_KEY }),
    respond: updateLicenseKey,
    scope: POLAR.SCOPE.LICENSE_KEYS,
  },
  { method: HTTP.METHOD.GET, pattern: new URLPattern({ pathname: POLAR_API.ORDER }), respond: readOrder, scope: POLAR.SCOPE.ORDERS },
  ...polarInvoiceEndpoints(orders),
  ...polarLicenseKeyEndpoints(licenseKeys),
  {
    method: HTTP.METHOD.POST,
    pattern: new URLPattern({ pathname: POLAR_API.REFUNDS }),
    respond: createRefund,
    scope: POLAR.SCOPE.REFUNDS_WRITE,
  },
  {
    method: HTTP.METHOD.GET,
    pattern: new URLPattern({ pathname: POLAR_API.REFUNDS }),
    respond: listRefunds,
    scope: POLAR.SCOPE.REFUNDS_WRITE,
  },
  ...POLAR_CHECKOUT_ENDPOINTS,
  ...POLAR_PRODUCT_ENDPOINTS,
  ...POLAR_DISCOUNT_ENDPOINTS,
  ...POLAR_DISPUTE_ENDPOINTS,
]

const isCutOff = (request: Request): boolean => {
  const match = new URLPattern({ pathname: POLAR_API.LICENSE_KEY }).exec(request.url)

  return Boolean(match && unreachableLicenseKeys.has(resourceId(match)))
}

const route = async (request: Request) => {
  if (isCutOff(request)) {
    throw new TypeError(`fetch failed: the test double cut ${request.url} off`)
  }

  const endpoint = ENDPOINTS.find(({ method, pattern }) => method === request.method && pattern.test(request.url))
  const match = endpoint?.pattern.exec(request.url)

  if (endpoint && match && grantedScopes.has(endpoint.scope)) {
    return endpoint.respond({ match, request })
  }

  if (endpoint) {
    return refuse({
      body: { error: "insufficient_scope" },
      reason: `the token lacks the ${endpoint.scope} scope`,
      status: HTTP.STATUS.FORBIDDEN,
    })
  }

  const { pathname } = new URL(request.url)

  return refuse({
    body: { detail: "Not Found" },
    reason: `the test double does not serve ${request.method} ${pathname}`,
    status: HTTP.STATUS.NOT_FOUND,
  })
}

const [apiUrl] = polarCore.buildRequest(HTTP.METHOD.GET, "/")

export const polarApi = {
  origin: new URL(apiUrl).origin,
  reset: resetPolar,

  respond: async (request: Request) => {
    if (request.headers.get("Authorization") === `Bearer ${env.POLAR_ACCESS_TOKEN}`) {
      return route(request)
    }

    return refuse({
      body: { detail: "Missing or invalid access token", error: "Unauthorized" } satisfies models.Unauthorized,
      reason: "the request does not carry POLAR_ACCESS_TOKEN",
      status: HTTP.STATUS.UNAUTHORIZED,
    })
  },
}

export const POLAR_PROVIDER_DOUBLES = [polarApi] as const satisfies readonly Testing["providerDouble"][]
