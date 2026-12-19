import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import { createPolarCore } from "@polar-sh/sdk/2026-10"
import { createBenefitGrantsService } from "@polar-sh/sdk/2026-10/services/benefit_grants"
import { createCheckoutsService } from "@polar-sh/sdk/2026-10/services/checkouts"
import { createCustomersService } from "@polar-sh/sdk/2026-10/services/customers"
import { createDiscountsService } from "@polar-sh/sdk/2026-10/services/discounts"
import { createDisputesService } from "@polar-sh/sdk/2026-10/services/disputes"
import { createLicenseKeysService } from "@polar-sh/sdk/2026-10/services/license_keys"
import { createOrdersService } from "@polar-sh/sdk/2026-10/services/orders"
import { createProductsService } from "@polar-sh/sdk/2026-10/services/products"
import { createRefundsService } from "@polar-sh/sdk/2026-10/services/refunds"

import { polarServerOf } from "~/src/integrations/polar/polar.boot"

export const polarCore = createPolarCore({ accessToken: env.POLAR_ACCESS_TOKEN, environment: polarServerOf(env.POLAR_SERVER) })

export const polar = {
  benefitGrants: createBenefitGrantsService(polarCore),
  checkouts: createCheckoutsService(polarCore),
  customers: createCustomersService(polarCore),
  discounts: createDiscountsService(polarCore),
  disputes: createDisputesService(polarCore),
  licenseKeys: createLicenseKeysService(polarCore),
  orders: createOrdersService(polarCore),
  products: createProductsService(polarCore),
  refunds: createRefundsService(polarCore),
}
