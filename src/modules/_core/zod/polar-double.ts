import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"
import * as zod from "zod"

import { POLAR } from "~/src/integrations/polar/polar.constants"

import type { RequestSchema } from "~/src/modules/_core/types/request-schema"

const MAX_PAGE_SIZE = 100

const METADATA_KEY_MAX_LENGTH = 40

const METADATA_MAX_KEYS = 50

const METADATA_VALUE_MAX_LENGTH = 500

const activationData = zod
  .record(
    zod.string().min(1).max(METADATA_KEY_MAX_LENGTH),
    zod.union([zod.string().min(1).max(METADATA_VALUE_MAX_LENGTH), zod.number(), zod.boolean()]),
  )
  .refine((data) => Object.keys(data).length <= METADATA_MAX_KEYS, `it holds at most ${METADATA_MAX_KEYS} keys`)

const adHocPrice = zod.strictObject({
  amount_type: zod.literal("fixed"),
  price_amount: zod.int().refine((amount) => amount === 0 || amount >= POLAR.PRICE.MINIMUM_AMOUNT, "below the minimum price"),
  price_currency: zod.literal(POLAR.PRICE.CURRENCY),
})

const benefitGrantsQuery = zod.strictObject({
  customer_id: zod.string().min(1),
  is_granted: zod.literal("true"),
  limit: zod.coerce.number().int().min(1).max(MAX_PAGE_SIZE),
  page: zod.coerce.number().int().min(1),
  sorting: zod.literal("-created_at"),
})

const customFieldData = zod.record(zod.string(), zod.union([zod.string(), zod.number(), zod.boolean(), zod.null()]))

const metadata = zod
  .record(zod.string().max(METADATA_KEY_MAX_LENGTH), zod.union([zod.string().max(METADATA_VALUE_MAX_LENGTH), zod.number(), zod.boolean()]))
  .refine((data) => Object.keys(data).length <= METADATA_MAX_KEYS, `metadata holds at most ${METADATA_MAX_KEYS} keys`)

const checkoutCreate = zod
  .strictObject({
    allow_discount_codes: zod.boolean(),
    custom_field_data: customFieldData.optional(),
    customer_email: zod.email(),
    customer_ip_address: zod.union([zod.ipv4(), zod.ipv6()]).nullable(),
    customer_name: zod.string(),
    embed_origin: zod
      .url()
      .refine((origin) => new URL(origin).origin === origin, "an origin, without a path")
      .optional(),
    external_customer_id: zod.string().min(1),
    locale: zod.string().min(1).optional(),
    metadata,
    prices: zod.record(zod.string(), zod.tuple([adHocPrice])).optional(),
    products: zod.tuple([zod.string()]),
    return_url: zod.url().optional(),
    success_url: zod.url(),
  } satisfies RequestSchema<models.CheckoutCreate>)
  .refine(({ prices = {}, products: [productId] }) => Object.keys(prices).every((pricedProductId) => pricedProductId === productId), {
    error: "Product is not set on that checkout.",
    path: ["prices"],
  })

const customerIdUpdate = zod.strictObject({ external_id: zod.string().min(1) } satisfies RequestSchema<models.CustomerUpdate>)

const customerSessionCreate = zod.strictObject({
  external_customer_id: zod.string().min(1),
  return_url: zod.url().nullable().optional(),
} satisfies RequestSchema<models.CustomerSessionCustomerExternalIDCreate>)

const customerUpdate = zod.strictObject({
  email: zod.email().exactOptional(),
} satisfies RequestSchema<models.CustomerUpdateExternalID>)

const discountCode = zod
  .string()
  .min(POLAR.DISCOUNT.CODE_MIN_LENGTH)
  .max(POLAR.DISCOUNT.CODE_MAX_LENGTH)
  .regex(/^[\dA-Za-z]+$/u)

const discountCreateFields = {
  code: discountCode,
  duration: zod.enum(POLAR.DISCOUNT.DURATION),
  duration_in_months: zod.int().positive().exactOptional(),
  ends_at: zod.iso.datetime({ offset: true }).exactOptional(),
  max_redemptions: zod.int().positive().exactOptional(),
  name: zod.string().min(1),
}

const fixedAmounts = zod.record(zod.literal(POLAR.PRICE.CURRENCY), zod.int().positive())

const discountCreate = zod.union([
  zod.strictObject({
    ...discountCreateFields,
    basis_points: zod.int().min(1).max(POLAR.BASIS_POINTS.PER_WHOLE),
    type: zod.literal(POLAR.DISCOUNT.TYPE.PERCENTAGE),
  } satisfies RequestSchema<models.DiscountPercentageCreate>),
  zod.strictObject({
    ...discountCreateFields,
    amounts: fixedAmounts,
    type: zod.literal(POLAR.DISCOUNT.TYPE.FIXED),
  } satisfies RequestSchema<models.DiscountFixedCreate>),
])

const discountsQuery = zod.strictObject({
  limit: zod.coerce.number().int().min(1).max(MAX_PAGE_SIZE),
  organization_id: zod.literal(env.POLAR_ORGANIZATION_ID),
  page: zod.coerce.number().int().min(1),
  sorting: zod.literal(POLAR.DISCOUNT.SORTING.NAME),
})

const disputesQuery = zod.strictObject({
  limit: zod.coerce.number().int().min(1).max(MAX_PAGE_SIZE),
  order_id: zod.string().min(1),
  page: zod.coerce.number().int().min(1),
  sorting: zod.literal(POLAR.DISPUTE.NEWEST_FIRST),
})

const licenseKeyActivate = zod.strictObject({
  conditions: activationData.optional(),
  key: zod.string().min(1),
  label: zod.string(),
  meta: activationData.optional(),
  organization_id: zod.literal(env.POLAR_ORGANIZATION_ID),
} satisfies RequestSchema<models.LicenseKeyActivate>)

const licenseKeyDeactivate = zod.strictObject({
  activation_id: zod.uuid(),
  key: zod.string().min(1),
  organization_id: zod.literal(env.POLAR_ORGANIZATION_ID),
} satisfies RequestSchema<models.LicenseKeyDeactivate>)

const licenseKeyUpdate = zod.strictObject({
  limit_activations: zod.int().positive().exactOptional(),
  status: zod.enum(POLAR.LICENSE_KEY_STATUS).exactOptional(),
} satisfies RequestSchema<models.LicenseKeyUpdate>)

const licenseKeyValidate = zod.strictObject({
  key: zod.string().min(1),
  organization_id: zod.literal(env.POLAR_ORGANIZATION_ID),
} satisfies RequestSchema<models.LicenseKeyValidate>)

const productName = zod.string().min(POLAR.PRODUCT.NAME_MIN_LENGTH)

const productCreate = zod.strictObject({
  description: zod.string().nullable().exactOptional(),
  name: productName,
  prices: zod.tuple([adHocPrice]),
  visibility: zod.enum(POLAR.PRODUCT.VISIBILITIES).exactOptional(),
} satisfies RequestSchema<models.ProductCreateOneTime>)

const productUpdate = zod.strictObject({
  description: zod.string().nullable().optional(),
  is_archived: zod.boolean().nullable().optional(),
  name: productName.nullable().optional(),
  visibility: zod.enum(POLAR.PRODUCT.VISIBILITIES).nullable().optional(),
} satisfies RequestSchema<models.ProductUpdate>)

const productsQuery = zod.strictObject({
  is_archived: zod.stringbool().optional(),
  limit: zod.coerce.number().int().min(1).max(MAX_PAGE_SIZE),
  organization_id: zod.literal(env.POLAR_ORGANIZATION_ID),
  page: zod.coerce.number().int().min(1),
  sorting: zod.literal(POLAR.PRODUCT.SORTING.NAME),
})

const refundCreate = zod.strictObject({
  amount: zod.int().positive(),
  comment: zod.string().nullable().optional(),
  metadata: zod.record(zod.string(), zod.string()).optional(),
  order_id: zod.string().min(1),
  reason: zod.enum(POLAR.REFUND.REASON),
} satisfies RequestSchema<models.RefundCreate>)

const refundsQuery = zod.strictObject({
  limit: zod.coerce.number().int().min(1).max(MAX_PAGE_SIZE),
  order_id: zod.string().min(1),
  page: zod.coerce.number().int().min(1),
  sorting: zod.string().optional(),
})

const resource = zod.object({ id: zod.string() })

export const polarDoubleZodSchemas = {
  benefitGrantsQuery,
  checkoutCreate,
  customerIdUpdate,
  customerSessionCreate,
  customerUpdate,
  discountCreate,
  discountsQuery,
  disputesQuery,
  licenseKeyActivate,
  licenseKeyDeactivate,
  licenseKeyUpdate,
  licenseKeyValidate,
  productCreate,
  productUpdate,
  productsQuery,
  refundCreate,
  refundsQuery,
  resource,
}
