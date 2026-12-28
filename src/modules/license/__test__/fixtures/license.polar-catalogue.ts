import { POLAR } from "~/src/integrations/polar/polar.constants"

import type { Testing } from "~/src/modules/_core/types/testing"
import { LICENSE_TEST_REGIONAL_BANDS, licensePolarProduct } from "~/src/modules/license/__test__/fixtures/polar-product"
import { LICENSE } from "~/src/modules/license/license.constants"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.server"

const LICENSE_KEY_PREFIX = "SAASYLAND"

const TIER_PRODUCTS = LICENSE.TIERS.map((tier) => ({ product: licensePolarProduct({ id: POLAR_PRODUCT_IDS[tier], tier }), tier }))

export const LICENSE_POLAR_CATALOGUE = {
  discounts: LICENSE_TEST_REGIONAL_BANDS.map(({ basisPoints, countries }) => ({
    basisPoints,
    id: `regional-pricing-${basisPoints}`,
    metadata: { [POLAR.DISCOUNT.METADATA.REGIONAL_COUNTRIES]: countries.join(",") },
    name: `Regional pricing ${basisPoints}`,
    products: TIER_PRODUCTS.map(({ product }) => product),
  })),
  licenseKeyBenefits: TIER_PRODUCTS.map(({ product, tier }) => ({
    activationLimit: LICENSE.ACTIVATION_LIMITS[tier],
    id: `${product.id}-license-keys`,
    prefix: LICENSE_KEY_PREFIX,
    products: [product],
  })),
  products: TIER_PRODUCTS.map(({ product }) => product),
} satisfies Testing["polarCatalogue"]
