import type { models, webhooks } from "@polar-sh/sdk/2026-10"
import type * as zod from "zod"

import type { POLAR } from "~/src/integrations/polar/polar.constants"
import type { getPolarDiscounts } from "~/src/integrations/polar/polar.discounts"
import type { getPolarProducts } from "~/src/integrations/polar/polar.products"
import type { polarZodSchemas } from "~/src/integrations/polar/polar.zod"

import type { Order } from "~/src/modules/order/order.types"

export interface Polar {
  catalogue: Awaited<ReturnType<typeof getPolarProducts>>
  catalogueProduct: Polar["catalogue"]["products"][number]
  createDiscount: zod.input<typeof polarZodSchemas.createDiscount>
  deleteDiscount: zod.input<typeof polarZodSchemas.deleteDiscount>
  discountCode: Polar["discountCodes"]["discounts"][number]
  discountCodes: Awaited<ReturnType<typeof getPolarDiscounts>>
  discountForm: Pick<Polar["createDiscount"], "amountType" | "code" | "duration" | "name"> & {
    readonly amount: string
    readonly endsOn: string
    readonly maxRedemptions: string
    readonly months: string
  }
  discountStatus: (typeof POLAR.DISCOUNT.STATUSES)[number]
  environment: keyof typeof POLAR.SERVER_BY_ENVIRONMENT
  eventHandler: {
    readonly events: readonly models.WebhookEventType[]
    readonly handle: (event: webhooks.WebhookPayload) => Promise<void>
  }
  priceSnapshot: zod.output<typeof polarZodSchemas.priceSnapshot>
  priceSnapshotInput: zod.input<typeof polarZodSchemas.priceSnapshot>
  scope: (typeof POLAR.SCOPE)[keyof typeof POLAR.SCOPE]
  productRow: Readonly<Polar["catalogueProduct"]> & Pick<Order["productSales"], "revenue" | "sales">
}
