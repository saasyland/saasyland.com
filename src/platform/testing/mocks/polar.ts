import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"
import * as zod from "zod"

import {
  DISPLAYED_KEY_CHARACTERS,
  POLAR_CUSTOMER_PORTAL_PATH,
  type PolarCatalogue,
  polarCheckoutProduct,
  polarCustomer,
  polarDiscount,
  polarLicenseKey,
  polarLicenseKeyGrant,
  polarOrder,
  polarProductPrice,
  polarRefund,
} from "~/src/platform/testing/lib/polar"
import {
  POLAR_DISCOUNTS_API,
  POLAR_DISCOUNT_ENDPOINTS,
  polarDiscountByCode,
  polarDiscountOf,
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
import {
  POLAR_PRODUCTS_API,
  POLAR_PRODUCT_ENDPOINTS,
  findPolarProduct,
  polarLicenseKeyBenefitOf,
  polarProductOf,
  resetPolarProducts,
  seedPolarLicenseKeyBenefit,
  seedPolarProduct,
} from "~/src/platform/testing/mocks/polar-products"
import {
  checkoutCreateSchema,
  customerSessionCreateSchema,
  customerUpdateSchema,
  licenseKeyActivateSchema,
  licenseKeyDeactivateSchema,
  licenseKeyUpdateSchema,
  refundCreateSchema,
} from "~/src/platform/testing/mocks/polar-requests"
import type { ProviderDouble } from "~/src/platform/testing/mocks/providers"

import { polarCore } from "~/src/integrations/polar/polar.config"
import {
  POLAR_CHECKOUT_ID_PLACEHOLDER,
  POLAR_CUSTOMER_SESSION_TOKEN_PARAM,
  POLAR_LICENSE_KEY_STATUS,
  POLAR_ORDER_STATUS,
  POLAR_PRICE_CURRENCY,
  POLAR_SCOPE,
  type PolarScope,
  polarCheckoutOrigin,
} from "~/src/integrations/polar/polar.constants"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { LICENSE_POLAR_CATALOGUE } from "~/src/modules/license/__test__/fixtures/license.polar-catalogue"

const CHECKOUT_LIFETIME_MS = 3_600_000
const CUSTOMER_SESSION_LIFETIME_MS = 3_600_000

export const POLAR_API = {
  CHECKOUTS: "/v1/checkouts/",
  CUSTOMER_SESSIONS: "/v1/customer-sessions/",
  EXTERNAL_CUSTOMER: "/v1/customers/external/:id",
  ...POLAR_DISCOUNTS_API,
  ...POLAR_DISPUTES_API,
  LICENSE_KEY: "/v1/license-keys/:id",
  LICENSE_KEY_ACTIVATION: "/v1/license-keys/activate",
  LICENSE_KEY_DEACTIVATION: "/v1/license-keys/deactivate",
  LICENSE_KEY_ROTATION: "/v1/license-keys/:id/rotate",
  ORDER: "/v1/orders/:id",
  ORDER_INVOICE: "/v1/orders/:id/invoice",
  ...POLAR_PRODUCTS_API,
  REFUNDS: "/v1/refunds/",
} as const

const CATALOGUES: readonly PolarCatalogue[] = [LICENSE_POLAR_CATALOGUE]

const checkouts = new Map<string, models.Checkout>()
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
    seedPolarDiscount(polarDiscount(env.POLAR_ORGANIZATION_ID, discount))
  }
  for (const benefit of catalogue.licenseKeyBenefits) {
    seedPolarLicenseKeyBenefit(benefit)
  }
}

const resetPolar = (): void => {
  resetPolarProducts()
  resetPolarDiscounts()
  checkouts.clear()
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

export const setPolarProductPrice = (productId: string, amount: number): void => {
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
  polarCustomerOf(externalId) ?? saveCustomer(polarCustomer(env.POLAR_ORGANIZATION_ID, externalId))

export const seedPolarCustomer = (externalId: string): models.CustomerIndividual => customerFor(externalId)

const customerOf = (order: models.Order): models.CustomerIndividual =>
  found(customers.get(order.customer_id), "customer of order", order.id)

export const polarCheckouts = (): models.Checkout[] => [...checkouts.values()]

export const polarLicenseKeyOf = (grant: models.BenefitGrantLicenseKeysWebhook): models.LicenseKeyWithActivations => {
  const licenseKeyId = found(grant.properties.license_key_id, "license key of grant", grant.id)
  return found(licenseKeys.get(licenseKeyId), "license key", licenseKeyId)
}

export const polarActivationConditions = (activationId: string): models.LicenseKeyActivate["conditions"] =>
  activationConditions.get(activationId)

const saveOrder = (order: models.Order): models.Order => {
  orders.set(order.id, order)
  return order
}

export const createPolarOrder = (
  { externalCustomerId, productId }: { readonly externalCustomerId: string; readonly productId: string },
  overrides: Partial<models.Order> = {},
): models.Order => {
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
  productId,
}: {
  readonly email: string
  readonly name: string
  readonly productId: string
}): models.Order => {
  const customer = saveCustomer({ ...polarCustomer(env.POLAR_ORGANIZATION_ID, email), email, external_id: null, name })
  return saveOrder(
    polarOrder({
      checkoutId: null,
      customer,
      metadata: {},
      product: polarProductOf(productId),
      status: POLAR_ORDER_STATUS.PAID,
    }),
  )
}

export const setPolarCustomerExternalId = (customerId: string, externalId: string): void => {
  const customer = found(customers.get(customerId), "customer", customerId)
  if (typeof customer.external_id === "string") {
    throw new TypeError(`Polar keeps the external ID of customer ${customerId} once it is set`)
  }
  if ([...customers.values()].some(({ external_id: id }) => id === externalId)) {
    throw new Error(`Another customer already has the external ID ${externalId}`)
  }
  saveCustomer({ ...customer, external_id: externalId })
}

const BASIS_POINTS_PER_WHOLE = 10_000

const polarDiscountAmount = (discount: models.Discount, amount: number): number => {
  if ("basis_points" in discount) {
    return Math.floor((amount * discount.basis_points) / BASIS_POINTS_PER_WHOLE)
  }
  return Math.min(amount, discount.amounts[POLAR_PRICE_CURRENCY] ?? 0)
}

export const applyPolarCheckoutDiscount = (clientSecret: string, code: string): models.Checkout => {
  const checkout = found(
    [...checkouts.values()].find(({ client_secret: secret }) => secret === clientSecret),
    "checkout with client secret",
    clientSecret,
  )
  if (!checkout.allow_discount_codes) {
    throw new Error(`Polar refuses discount code ${code}: checkout ${checkout.id} does not allow discount codes`)
  }
  const discount = found(polarDiscountByCode(code), "discount with code", code)
  const discountAmount = polarDiscountAmount(discount, checkout.amount)
  const discounted: models.Checkout = {
    ...checkout,
    discount_amount: discountAmount,
    discount_id: discount.id,
    net_amount: checkout.amount - discountAmount,
    total_amount: checkout.amount - discountAmount,
  }
  checkouts.set(checkout.id, discounted)
  return discounted
}

const orderDiscount = (checkout: models.Checkout): Partial<models.Order> => {
  if (checkout.discount_id === null) {
    return {}
  }
  const discount = found(polarDiscountOf(checkout.discount_id), "discount", checkout.discount_id)
  const net = checkout.amount - checkout.discount_amount
  return {
    discount,
    discount_amount: checkout.discount_amount,
    discount_id: discount.id,
    net_amount: net,
    refundable_amount: net,
    total_amount: net,
  }
}

export const payPolarCheckout = (checkoutId: string, customFieldData: models.Order["custom_field_data"] = {}): models.Order => {
  const checkout = found(checkouts.get(checkoutId), "checkout", checkoutId)
  const externalCustomerId = found(checkout.external_customer_id, "external customer of checkout", checkoutId)
  const catalogueProduct = polarProductOf(found(checkout.product_id, "product of checkout", checkoutId))
  const product = { ...catalogueProduct, price: { ...catalogueProduct.price, amount: checkout.amount } }
  const unticked = (catalogueProduct.requiredCheckboxes ?? []).filter((slug) => customFieldData[slug] !== true)
  if (unticked.length > 0) {
    throw new Error(`Polar refuses to confirm checkout ${checkoutId}: the buyer must tick ${unticked.join(", ")}`)
  }
  checkouts.set(checkoutId, { ...checkout, status: "succeeded" })
  const order = polarOrder({
    checkoutId,
    customer: customerFor(externalCustomerId),
    metadata: checkout.metadata,
    product,
    status: POLAR_ORDER_STATUS.PAID,
  })
  return saveOrder({ ...order, ...orderDiscount(checkout), custom_field_data: customFieldData })
}

export const refundPolarOrder = (orderId: string, amount: number): models.Order => {
  const order = found(orders.get(orderId), "order", orderId)
  const refunded = order.refunded_amount + amount
  return saveOrder({
    ...order,
    refundable_amount: order.net_amount - refunded,
    refunded_amount: refunded,
    status: refunded < order.net_amount ? POLAR_ORDER_STATUS.PARTIALLY_REFUNDED : POLAR_ORDER_STATUS.REFUNDED,
  })
}

export const grantPolarLicenseKey = (
  order: models.Order,
  productId: string = found(order.product_id, "product of order", order.id),
): models.BenefitGrantLicenseKeysWebhook => {
  const benefit = polarLicenseKeyBenefitOf(productId)
  const customer = customerOf(order)
  const licenseKey = polarLicenseKey({ benefit, customer })
  licenseKeys.set(licenseKey.id, licenseKey)
  const grant = polarLicenseKeyGrant({ benefit, customer, licenseKey, orderId: order.id })
  licenseKeyGrants.set(order.id, grant)
  return grant
}

export const polarLicenseKeyGrantOf = (orderId: string): models.BenefitGrantLicenseKeysWebhook =>
  found(licenseKeyGrants.get(orderId), "licence-key grant of order", orderId)

export const polarOrderOf = (orderId: string): models.Order => found(orders.get(orderId), "order", orderId)

export const createPolarDispute = (orderId: string, status: models.DisputeStatus, fields: Partial<models.Dispute> = {}): models.Dispute => {
  const order = polarOrderOf(orderId)
  return seedPolarDispute({ customer: customerOf(order), fields, order, status })
}

export const cutOffPolarLicenseKey = (key: string): void => {
  const licenseKey = found(
    [...licenseKeys.values()].find((candidate) => candidate.key === key),
    "license key",
    key,
  )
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

const addActivation = (
  licenseKey: models.LicenseKeyWithActivations,
  { label, meta }: Pick<models.LicenseKeyActivationBase, "label" | "meta">,
): models.LicenseKeyActivationBase => {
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

export const activatePolarLicenseKey = (
  grant: models.BenefitGrantLicenseKeysWebhook,
  label: string,
  meta: models.LicenseKeyActivationBase["meta"] = {},
): models.LicenseKeyActivationBase => addActivation(polarLicenseKeyOf(grant), { label, meta })

const MAX_REFUNDS_PAGE_SIZE = 100

const createCheckout = async (request: Request) => {
  const body = checkoutCreateSchema.safeParse(await request.json())
  if (!body.success) {
    return invalid("body", zod.prettifyError(body.error))
  }
  const [productId] = body.data.products
  const catalogueProduct = findPolarProduct(productId)
  if (catalogueProduct === undefined) {
    return invalid("body.products", `${productId} is not a product of the organization`)
  }
  const id = crypto.randomUUID()
  const clientSecret = `polar_c_${id.replaceAll("-", "")}`
  const createdAt = new Date()
  const product = polarCheckoutProduct(env.POLAR_ORGANIZATION_ID, catalogueProduct)
  const price = polarProductPrice(catalogueProduct)
  const amount = body.data.prices?.[productId]?.[0].price_amount ?? catalogueProduct.price.amount
  const checkout: models.Checkout = {
    active_trial_interval: null,
    active_trial_interval_count: null,
    allow_discount_codes: body.data.allow_discount_codes,
    allow_trial: null,
    amount,
    attached_custom_fields: [],
    billing_address_fields: {
      city: "disabled",
      country: "required",
      line1: "disabled",
      line2: "disabled",
      postal_code: "disabled",
      state: "disabled",
    },
    client_secret: clientSecret,
    created_at: createdAt.toISOString(),
    currency: price.price_currency,
    custom_field_data: body.data.custom_field_data ?? {},
    customer_billing_address: null,
    customer_billing_name: null,
    customer_email: body.data.customer_email,
    customer_id: null,
    customer_ip_address: body.data.customer_ip_address,
    customer_metadata: {},
    customer_name: body.data.customer_name,
    customer_tax_id: null,
    discount: null,
    discount_amount: 0,
    discount_id: null,
    embed_origin: body.data.embed_origin ?? null,
    expires_at: new Date(createdAt.getTime() + CHECKOUT_LIFETIME_MS).toISOString(),
    external_customer_id: body.data.external_customer_id,
    id,
    is_business_customer: false,
    is_discount_applicable: true,
    is_free_product_price: false,
    is_payment_form_required: true,
    is_payment_required: true,
    is_payment_setup_required: false,
    locale: body.data.locale ?? null,
    max_units: null,
    metadata: body.data.metadata,
    min_units: null,
    modified_at: null,
    net_amount: amount,
    organization_id: env.POLAR_ORGANIZATION_ID,
    payment_method_type: null,
    payment_processor: "stripe",
    payment_processor_metadata: {},
    prices: { [product.id]: product.prices },
    product,
    product_id: product.id,
    product_price: price,
    product_price_id: price.id,
    products: [product],
    require_billing_address: false,
    return_url: body.data.return_url ?? null,
    status: "open",
    subscription_id: null,
    success_url: body.data.success_url.replaceAll(POLAR_CHECKOUT_ID_PLACEHOLDER, id),
    tax_amount: null,
    tax_behavior: null,
    total_amount: amount,
    trial_end: null,
    trial_interval: null,
    trial_interval_count: null,
    units: null,
    url: `${polarCheckoutOrigin(env.POLAR_SERVER)}/checkout/${clientSecret}`,
  }
  checkouts.set(id, checkout)
  return respond(HTTP_STATUS.CREATED, checkout)
}

const createCustomerSession = async (request: Request) => {
  const body = customerSessionCreateSchema.safeParse(await request.json())
  if (!body.success) {
    return invalid("body", zod.prettifyError(body.error))
  }
  const customer = [...customers.values()].find(({ external_id: id }) => id === body.data.external_customer_id)
  if (customer === undefined) {
    return invalid("body.external_customer_id", "Customer does not exist.")
  }
  const createdAt = new Date()
  const token = `polar_cst_${crypto.randomUUID().replaceAll("-", "")}`
  const portal = new URL(POLAR_CUSTOMER_PORTAL_PATH, polarCheckoutOrigin(env.POLAR_SERVER))
  portal.searchParams.set(POLAR_CUSTOMER_SESSION_TOKEN_PARAM, token)
  return respond(HTTP_STATUS.CREATED, {
    created_at: createdAt.toISOString(),
    customer,
    customer_id: customer.id,
    customer_portal_url: portal.toString(),
    expires_at: new Date(createdAt.getTime() + CUSTOMER_SESSION_LIFETIME_MS).toISOString(),
    id: crypto.randomUUID(),
    modified_at: null,
    return_url: body.data.return_url ?? null,
    token,
  } satisfies models.CustomerSession)
}

const activateLicenseKey = async (request: Request) => {
  const body = licenseKeyActivateSchema.safeParse(await request.json())
  if (!body.success) {
    return invalid("body", zod.prettifyError(body.error))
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
  const activation = addActivation(licenseKey, { label: body.data.label, meta: body.data.meta ?? {} })
  activationConditions.set(activation.id, body.data.conditions)
  return respond(HTTP_STATUS.OK, {
    ...activation,
    license_key: { ...granted, status: POLAR_LICENSE_KEY_STATUS.GRANTED },
  } satisfies models.LicenseKeyActivationCreated)
}

const deactivateLicenseKey = async (request: Request) => {
  const body = licenseKeyDeactivateSchema.safeParse(await request.json())
  if (!body.success) {
    return invalid("body", zod.prettifyError(body.error))
  }
  const licenseKey = [...licenseKeys.values()].find(({ key }) => key === body.data.key)
  if (licenseKey?.activations.some(({ id }) => id === body.data.activation_id) !== true) {
    return notFound()
  }
  licenseKeys.set(licenseKey.id, { ...licenseKey, activations: licenseKey.activations.filter(({ id }) => id !== body.data.activation_id) })
  return respond(HTTP_STATUS.NO_CONTENT)
}

const updateLicenseKey = async (request: Request, match: URLPatternResult) => {
  const licenseKeyId = resourceId(match)
  const body = licenseKeyUpdateSchema.safeParse(await request.json())
  if (!body.success) {
    return invalid("body", zod.prettifyError(body.error))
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
  const { activations: _activations, ...read } = updated
  return respond(HTTP_STATUS.OK, read satisfies models.LicenseKeyRead)
}

const updateExternalCustomer = async (request: Request, match: URLPatternResult) => {
  const body = customerUpdateSchema.safeParse(await request.json())
  if (!body.success) {
    return invalid("body", zod.prettifyError(body.error))
  }
  const customer = polarCustomerOf(resourceId(match))
  if (customer === undefined) {
    return notFound()
  }
  return respond(HTTP_STATUS.OK, saveCustomer({ ...customer, ...(body.data.email === undefined ? {} : { email: body.data.email }) }))
}

const createRefund = async (request: Request) => {
  const body = refundCreateSchema.safeParse(await request.json())
  if (!body.success) {
    return invalid("body", zod.prettifyError(body.error))
  }
  const { amount, metadata = {}, order_id: orderId, reason } = body.data
  const order = orders.get(orderId)
  if (order === undefined) {
    return notFound()
  }
  if (amount > order.refundable_amount) {
    return invalid("body", `the order ${orderId} has ${String(order.refundable_amount)} left to refund`)
  }
  const refund = { ...polarRefund(refundPolarOrder(orderId, amount), { amount, reason }), metadata }
  refunds.set(refund.id, refund)
  return respond(HTTP_STATUS.CREATED, refund)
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
    return invalid("query", zod.prettifyError(query.error))
  }
  const { limit, order_id: orderId, page } = query.data
  const items = [...refunds.values()].filter((refund) => refund.order_id === orderId)
  return respond(HTTP_STATUS.OK, {
    items: items.slice((page - 1) * limit, page * limit),
    pagination: { max_page: Math.max(1, Math.ceil(items.length / limit)), total_count: items.length },
  } satisfies models.ListResourceRefund)
}

export const polarInvoiceUrl = (orderId: string): string => `${polarCheckoutOrigin(env.POLAR_SERVER)}/invoices/${orderId}.pdf`

const readInvoice = (_request: Request, match: URLPatternResult): Response => {
  const orderId = resourceId(match)
  const order = orders.get(orderId)
  if (order?.is_invoice_generated !== true) {
    return notFound()
  }
  return respond(HTTP_STATUS.OK, { url: polarInvoiceUrl(orderId) } satisfies models.OrderInvoice)
}

const INVOICE_STATUSES: ReadonlySet<models.OrderStatus> = new Set([
  POLAR_ORDER_STATUS.PAID,
  POLAR_ORDER_STATUS.PARTIALLY_REFUNDED,
  POLAR_ORDER_STATUS.REFUNDED,
])

const generateInvoice = (_request: Request, match: URLPatternResult) => {
  const orderId = resourceId(match)
  const order = orders.get(orderId)
  if (order === undefined) {
    return notFound()
  }
  if (!INVOICE_STATUSES.has(order.status)) {
    return refuse(
      HTTP_STATUS.CONFLICT,
      {
        detail: "Order is not eligible for invoice generation.",
        error: "OrderNotEligibleForInvoice",
      } satisfies models.OrderNotEligibleForInvoice,
      `order ${orderId} is ${order.status}`,
    )
  }
  if (order.billing_name === null || order.billing_address === null) {
    return refuse(
      HTTP_STATUS.UNPROCESSABLE_CONTENT,
      {
        detail: "Order is missing billing name or address.",
        error: "MissingInvoiceBillingDetails",
      } satisfies models.MissingInvoiceBillingDetails,
      `order ${orderId} has no billing name or address`,
    )
  }
  saveOrder({ ...order, is_invoice_generated: true })
  return respond(HTTP_STATUS.ACCEPTED, {})
}

const ROTATABLE_LICENSE_KEY_STATUSES: ReadonlySet<string> = new Set([POLAR_LICENSE_KEY_STATUS.GRANTED, POLAR_LICENSE_KEY_STATUS.DISABLED])

const rotateLicenseKey = (_request: Request, match: URLPatternResult) => {
  const licenseKey = licenseKeys.get(resourceId(match))
  if (licenseKey === undefined) {
    return notFound()
  }
  if (!ROTATABLE_LICENSE_KEY_STATUSES.has(licenseKey.status)) {
    return refuse(
      HTTP_STATUS.BAD_REQUEST,
      { detail: "License key cannot be rotated" },
      `the license key ${licenseKey.id} is ${licenseKey.status}`,
    )
  }
  const key = `${licenseKey.key.slice(0, licenseKey.key.indexOf("-") + 1)}${crypto.randomUUID().toUpperCase()}`
  const rotated = { ...licenseKey, display_key: `****-${key.slice(-DISPLAYED_KEY_CHARACTERS)}`, key, modified_at: new Date().toISOString() }
  licenseKeys.set(rotated.id, rotated)
  const { activations: _activations, ...read } = rotated
  return respond(HTTP_STATUS.OK, read)
}

const readLicenseKey = (_request: Request, match: URLPatternResult): Response => {
  const licenseKey = licenseKeys.get(resourceId(match))
  if (licenseKey === undefined) {
    return notFound()
  }
  return respond(HTTP_STATUS.OK, licenseKey)
}

const readOrder = (_request: Request, match: URLPatternResult): Response => {
  const order = orders.get(resourceId(match))
  if (order === undefined) {
    return notFound()
  }
  return respond(HTTP_STATUS.OK, { ...order, customer: customerOf(order) })
}

const ENDPOINTS: readonly Endpoint[] = [
  { method: "POST", pattern: new URLPattern({ pathname: POLAR_API.CHECKOUTS }), respond: createCheckout, scope: POLAR_SCOPE.CHECKOUTS },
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
  { method: "GET", pattern: new URLPattern({ pathname: POLAR_API.ORDER_INVOICE }), respond: readInvoice, scope: POLAR_SCOPE.ORDERS },
  { method: "POST", pattern: new URLPattern({ pathname: POLAR_API.ORDER_INVOICE }), respond: generateInvoice, scope: POLAR_SCOPE.ORDERS },
  { method: "POST", pattern: new URLPattern({ pathname: POLAR_API.REFUNDS }), respond: createRefund, scope: POLAR_SCOPE.REFUNDS_WRITE },
  { method: "GET", pattern: new URLPattern({ pathname: POLAR_API.REFUNDS }), respond: listRefunds, scope: POLAR_SCOPE.REFUNDS_WRITE },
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
      return refuse(HTTP_STATUS.FORBIDDEN, { error: "insufficient_scope" }, `the token lacks the ${endpoint.scope} scope`)
    }
    if (endpoint.method === request.method && match !== null) {
      return endpoint.respond(request, match)
    }
  }
  const { pathname } = new URL(request.url)
  return refuse(HTTP_STATUS.NOT_FOUND, { detail: "Not Found" }, `the test double does not serve ${request.method} ${pathname}`)
}

export const polarApi = {
  origin: new URL(polarCore.buildRequest("GET", "/")[0]).origin,
  reset: resetPolar,
  respond: async (request: Request) => {
    if (request.headers.get("Authorization") !== `Bearer ${env.POLAR_ACCESS_TOKEN}`) {
      return refuse(
        HTTP_STATUS.UNAUTHORIZED,
        { detail: "Missing or invalid access token", error: "Unauthorized" } satisfies models.Unauthorized,
        "the request does not carry POLAR_ACCESS_TOKEN",
      )
    }
    return route(request)
  },
}

export const POLAR_PROVIDER_DOUBLES = [polarApi] as const satisfies readonly ProviderDouble[]
