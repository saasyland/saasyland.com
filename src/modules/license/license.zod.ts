import { API_ENDPOINT, apiZodSchemas } from "@saasyland/stack/api"
import * as zod from "zod"

import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"
import { deLocalizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import { ZOD_FIELDS } from "~/src/modules/_core/constants/zod-fields"
import type { ColumnFields } from "~/src/modules/_core/types/column-fields"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { searchParamsZodSchemas } from "~/src/modules/_core/zod/search-params"
import { LICENSE } from "~/src/modules/license/license.constants"
import type { license } from "~/src/modules/license/license.schema"
import type { order } from "~/src/modules/order/order.schema"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const startCheckout = zod
  .object({ tier: zod.enum(LICENSE.TIERS) } satisfies ColumnFields<typeof license>)
  .extend({ locale: fieldsZodSchemas.locale, redirect: authZodSchemas.callbackPath.optional(), returnPath: authZodSchemas.callbackPath })

const deactivateLicense = zod.object({
  activationId: zod.uuid(),
})

const assignOrderForm = zod.object({
  userId: zod.string().min(ZOD_FIELDS.MIN_LENGTH, { error: LICENSE.ASSIGNMENT_VALIDATION.ACCOUNT_REQUIRED }),
})

const assignUnlicensedOrder = assignOrderForm.extend({ orderId: fieldsZodSchemas.id })

const getUserActivations = zod.object({
  userIds: zod.array(fieldsZodSchemas.id).min(ZOD_FIELDS.MIN_LENGTH).max(PAGINATION.PAGE_SIZE.DEFAULT),
})

const getUpgradePrice = zod.object({
  tier: zod.enum(LICENSE.TIERS),
} satisfies ColumnFields<typeof license>)

const chargedAmounts = zod.object({
  discountAmount: zod.number(),
  netAmount: zod.number(),
  refundedAmount: zod.number(),
  refundedTaxAmount: zod.number(),
  subtotalAmount: zod.number(),
} satisfies ColumnFields<typeof order>)

const licenseGrant = zod
  .object({ order_id: zod.string(), properties: zod.object({ license_key_id: zod.string() }) })
  .transform(({ order_id: orderId, properties }) => ({ licenseKeyId: properties.license_key_id, orderId }))

const upgradeOrigin = zod
  .object({
    [LICENSE.CHECKOUT_METADATA.UPGRADE_FROM_ORDER]: fieldsZodSchemas.id,
    [LICENSE.CHECKOUT_METADATA.UPGRADE_FROM_TIER]: zod.enum(LICENSE.TIERS),
  })
  .transform((metadata) => ({
    order: metadata[LICENSE.CHECKOUT_METADATA.UPGRADE_FROM_ORDER],
    tier: metadata[LICENSE.CHECKOUT_METADATA.UPGRADE_FROM_TIER],
  }))

const withdrawalConsent = zod
  .object({
    created_at: zod.string(),
    custom_field_data: zod.object({ [LICENSE.CHECKOUT_FIELD.WITHDRAWAL_CONSENT]: zod.literal(true) }),
  })
  .transform(({ created_at: createdAt }) => new Date(createdAt))

const tierOffer = zod.looseObject({ sku: zod.string() })

const applicationNode = zod.looseObject({
  "@type": zod.literal("SoftwareApplication"),
  offers: zod.array(tierOffer),
})

const productNode = zod.looseObject({
  "@type": zod.literal("Product"),
  offers: zod.looseObject({}),
  sku: zod.enum(LICENSE.TIERS),
})

const structuredData = zod.looseObject({ "@graph": zod.array(zod.looseObject({})) })

const TIER_PAGES = new Set<string>([ROUTES.APP.INDEX, ROUTES.APP.LICENSE])

const licenseSearch = zod.object({
  checkoutId: searchParamsZodSchemas.param(zod.uuid()),
  redirect: searchParamsZodSchemas.param(authZodSchemas.callbackPath),
  tables: searchParamsZodSchemas.tables(),
  tier: searchParamsZodSchemas.option(LICENSE.TIERS),
})

const redirectTier = authZodSchemas.callbackPath
  .transform((redirect) => new URL(redirect, APP_URL))
  .refine(({ pathname }) => TIER_PAGES.has(deLocalizePathname(pathname)))
  .transform(({ searchParams }) => licenseSearch.parse(Object.fromEntries(searchParams)).tier)
  .pipe(zod.enum(LICENSE.TIERS))

const tierAmounts = zod.object({ regional: zod.number().nonnegative().optional(), regular: zod.number().nonnegative() })

const region = zod.object({
  country: zod.string().regex(LICENSE.COUNTRY_CODE_PATTERN),
  discount: zod.number().positive().max(1),
})

const tierPrices = zod.object({
  currency: zod.string().regex(LICENSE.CURRENCY_CODE_PATTERN),
  region: region.optional(),
  tiers: zod.partialRecord(zod.enum(LICENSE.TIERS), tierAmounts),
})

const { body } = API_ENDPOINT.ACTIVATE.request.shape

const activationMeta = body.omit({ label: true }).extend({ machine: apiZodSchemas.machineId }).partial()

const activationPlatform = body.pick({ platform: true })

const bundleMetadata = zod.object({ [LICENSE.BUNDLE.METADATA.SHA256]: apiZodSchemas.sha256 })

const signedBundle = zod.object({
  expiry: zod.string(),
  signature: zod.string(),
  version: apiZodSchemas.version,
})

export const licenseZodSchemas = {
  activationMeta,
  activationPlatform,
  applicationNode,
  assignOrderForm,
  assignUnlicensedOrder,
  bundleMetadata,
  chargedAmounts,
  deactivateLicense,
  getUpgradePrice,
  getUserActivations,
  licenseGrant,
  licenseSearch,
  productNode,
  redirectTier,
  signedBundle,
  startCheckout,
  structuredData,
  tierPrices,
  upgradeOrigin,
  withdrawalConsent,
}
