import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"

import { polarCheckoutProduct, polarProductPrice } from "~/src/platform/testing/lib/polar"
import { discountedPolarCheckout } from "~/src/platform/testing/mocks/polar-discounts"
import { type Endpoint, invalid, missing, readsBody, respond } from "~/src/platform/testing/mocks/polar-http"
import { findPolarProduct } from "~/src/platform/testing/mocks/polar-products"
import { checkoutCreateSchema } from "~/src/platform/testing/mocks/polar-requests"

import { polarCheckoutOrigin } from "~/src/integrations/polar/polar.boot"
import { POLAR_CHECKOUT_ID_PLACEHOLDER, POLAR_SCOPE } from "~/src/integrations/polar/polar.constants"

import { HTTP_METHOD, HTTP_STATUS } from "~/src/modules/_core/constants/api"

const CHECKOUT_LIFETIME_MS = 3_600_000

export const POLAR_CHECKOUTS_API = {
  CHECKOUTS: "/v1/checkouts/",
} as const

const checkouts = new Map<string, models.Checkout>()

export const resetPolarCheckouts = (): void => {
  checkouts.clear()
}

export const savePolarCheckout = (checkout: models.Checkout): models.Checkout => {
  checkouts.set(checkout.id, checkout)

  return checkout
}

export const polarCheckoutOf = (checkoutId: string): models.Checkout =>
  checkouts.get(checkoutId) ?? missing({ id: checkoutId, kind: "checkout" })

export const polarCheckouts = (): models.Checkout[] => [...checkouts.values()]

export const applyPolarCheckoutDiscount = ({
  clientSecret,
  code,
}: {
  readonly clientSecret: string
  readonly code: string
}): models.Checkout => {
  const checkout =
    [...checkouts.values()].find(({ client_secret: secret }) => secret === clientSecret) ??
    missing({ id: clientSecret, kind: "checkout with client secret" })
  const discounted = discountedPolarCheckout({ checkout, code })

  return savePolarCheckout(discounted)
}

const createCheckout = readsBody({
  answer: ({ data }) => {
    const [productId] = data.products

    const catalogueProduct = findPolarProduct(productId)
    if (catalogueProduct) {
      const id = crypto.randomUUID()
      const clientSecret = `polar_c_${id.replaceAll("-", "")}`
      const createdAt = new Date()
      const product = polarCheckoutProduct({ organizationId: env.POLAR_ORGANIZATION_ID, product: catalogueProduct })
      const price = polarProductPrice(catalogueProduct)
      const [adHocPrice] = data.prices?.[productId] ?? []
      const amount = adHocPrice?.price_amount ?? catalogueProduct.price.amount
      const checkout: models.Checkout = {
        active_trial_interval: null,
        active_trial_interval_count: null,
        allow_discount_codes: data.allow_discount_codes,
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
        custom_field_data: data.custom_field_data ?? {},
        customer_billing_address: null,
        customer_billing_name: null,
        customer_email: data.customer_email,
        customer_id: null,
        customer_ip_address: data.customer_ip_address,
        customer_metadata: {},
        customer_name: data.customer_name,
        customer_tax_id: null,
        discount: null,
        discount_amount: 0,
        discount_id: null,
        embed_origin: data.embed_origin ?? null,
        expires_at: new Date(createdAt.getTime() + CHECKOUT_LIFETIME_MS).toISOString(),
        external_customer_id: data.external_customer_id,
        id,
        is_business_customer: false,
        is_discount_applicable: true,
        is_free_product_price: false,
        is_payment_form_required: true,
        is_payment_required: true,
        is_payment_setup_required: false,
        locale: data.locale ?? null,
        max_units: null,
        metadata: data.metadata,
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
        return_url: data.return_url ?? null,
        status: "open",
        subscription_id: null,
        success_url: data.success_url.replaceAll(POLAR_CHECKOUT_ID_PLACEHOLDER, id),
        tax_amount: null,
        tax_behavior: null,
        total_amount: amount,
        trial_end: null,
        trial_interval: null,
        trial_interval_count: null,
        units: null,
        url: `${polarCheckoutOrigin(env.POLAR_SERVER)}/checkout/${clientSecret}`,
      }
      savePolarCheckout(checkout)

      return respond({ body: checkout, status: HTTP_STATUS.CREATED })
    }

    return invalid({ issues: `${productId} is not a product of the organization`, location: "body.products" })
  },

  schema: checkoutCreateSchema,
})

export const POLAR_CHECKOUT_ENDPOINTS: readonly Endpoint[] = [
  {
    method: HTTP_METHOD.POST,
    pattern: new URLPattern({ pathname: POLAR_CHECKOUTS_API.CHECKOUTS }),
    respond: createCheckout,
    scope: POLAR_SCOPE.CHECKOUTS,
  },
]
