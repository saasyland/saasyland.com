import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"
import * as zod from "zod"

import { MAX_PAGE_SIZE, type RequestSchema } from "~/src/platform/testing/mocks/polar-http"
import { adHocPriceSchema } from "~/src/platform/testing/mocks/polar-products"

import { POLAR_LICENSE_KEY_STATUS, POLAR_REFUND_REASON } from "~/src/integrations/polar/polar.constants"

const METADATA_MAX_KEYS = 50
const METADATA_KEY_MAX_LENGTH = 40
const METADATA_VALUE_MAX_LENGTH = 500

const metadataSchema = zod
  .record(zod.string().max(METADATA_KEY_MAX_LENGTH), zod.union([zod.string().max(METADATA_VALUE_MAX_LENGTH), zod.number(), zod.boolean()]))
  .refine((metadata) => Object.keys(metadata).length <= METADATA_MAX_KEYS, `metadata holds at most ${String(METADATA_MAX_KEYS)} keys`)

const customFieldDataSchema = zod.record(zod.string(), zod.union([zod.string(), zod.number(), zod.boolean(), zod.null()]))

export const checkoutCreateSchema = zod
  .strictObject({
    allow_discount_codes: zod.boolean(),
    custom_field_data: customFieldDataSchema.optional(),
    customer_email: zod.email(),
    customer_ip_address: zod.union([zod.ipv4(), zod.ipv6()]).nullable(),
    customer_name: zod.string(),
    embed_origin: zod
      .url()
      .refine((origin) => new URL(origin).origin === origin, "an origin, without a path")
      .optional(),
    external_customer_id: zod.string().min(1),
    locale: zod.string().min(1).optional(),
    metadata: metadataSchema,
    prices: zod.record(zod.string(), zod.tuple([adHocPriceSchema])).optional(),
    products: zod.tuple([zod.string()]),
    return_url: zod.url().optional(),
    success_url: zod.url(),
  } satisfies RequestSchema<models.CheckoutCreate>)
  .refine(({ prices = {}, products: [productId] }) => Object.keys(prices).every((pricedProductId) => pricedProductId === productId), {
    error: "Product is not set on that checkout.",
    path: ["prices"],
  })

const activationDataSchema = zod
  .record(
    zod.string().min(1).max(METADATA_KEY_MAX_LENGTH),
    zod.union([zod.string().min(1).max(METADATA_VALUE_MAX_LENGTH), zod.number(), zod.boolean()]),
  )
  .refine((data) => Object.keys(data).length <= METADATA_MAX_KEYS, `it holds at most ${String(METADATA_MAX_KEYS)} keys`)

export const licenseKeyActivateSchema = zod.strictObject({
  conditions: activationDataSchema.optional(),
  key: zod.string().min(1),
  label: zod.string(),
  meta: activationDataSchema.optional(),
  organization_id: zod.literal(env.POLAR_ORGANIZATION_ID),
} satisfies RequestSchema<models.LicenseKeyActivate>)

export const licenseKeyValidateSchema = zod.strictObject({
  key: zod.string().min(1),
  organization_id: zod.literal(env.POLAR_ORGANIZATION_ID),
} satisfies RequestSchema<models.LicenseKeyValidate>)

export const licenseKeyUpdateSchema = zod.strictObject({
  limit_activations: zod.int().positive().exactOptional(),
  status: zod.enum(POLAR_LICENSE_KEY_STATUS).exactOptional(),
} satisfies RequestSchema<models.LicenseKeyUpdate>)

export const refundCreateSchema = zod.strictObject({
  amount: zod.int().positive(),
  comment: zod.string().nullable().optional(),
  metadata: zod.record(zod.string(), zod.string()).optional(),
  order_id: zod.string().min(1),
  reason: zod.enum(POLAR_REFUND_REASON),
} satisfies RequestSchema<models.RefundCreate>)

export const customerSessionCreateSchema = zod.strictObject({
  external_customer_id: zod.string().min(1),
  return_url: zod.url().nullable().optional(),
} satisfies RequestSchema<models.CustomerSessionCustomerExternalIDCreate>)

export const licenseKeyDeactivateSchema = zod.strictObject({
  activation_id: zod.uuid(),
  key: zod.string().min(1),
  organization_id: zod.literal(env.POLAR_ORGANIZATION_ID),
} satisfies RequestSchema<models.LicenseKeyDeactivate>)

export const customerUpdateSchema = zod.strictObject({
  email: zod.email().exactOptional(),
} satisfies RequestSchema<models.CustomerUpdateExternalID>)

export const customerIdUpdateSchema = zod.strictObject({ external_id: zod.string().min(1) } satisfies RequestSchema<models.CustomerUpdate>)

export const benefitGrantsQuerySchema = zod.strictObject({
  customer_id: zod.string().min(1),
  is_granted: zod.literal("true"),
  limit: zod.coerce.number().int().min(1).max(MAX_PAGE_SIZE),
  page: zod.coerce.number().int().min(1),
  sorting: zod.literal("-created_at"),
})
