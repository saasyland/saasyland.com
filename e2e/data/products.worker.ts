import { seedPolarCatalogue } from "~/src/lib/testing/mocks/polar"

import { TEST_CATALOGUE, TEST_CATALOGUE_LICENSE_KEYS } from "~/e2e/data/products"
import { TABLE_ROWS } from "~/e2e/data/table-rows"
import { TEST_WORKER_KIND } from "~/e2e/data/worker"
import type { E2e } from "~/e2e/e2e.types"

export const PRODUCTS_TEST_WORKER = [
  {
    kind: TEST_WORKER_KIND.SETUP,

    setup: () => {
      seedPolarCatalogue({
        discounts: TABLE_ROWS.map(({ name, slug }) => ({
          basisPoints: 1000,
          code: slug.toUpperCase(),
          id: slug,
          metadata: {},
          name,
          products: [],
        })),
        licenseKeyBenefits: TEST_CATALOGUE_LICENSE_KEYS,
        products: [
          ...Object.values(TEST_CATALOGUE),
          ...TABLE_ROWS.map(({ name, slug }) => ({ id: slug, name, price: TEST_CATALOGUE.KIT.price, recurringInterval: null })),
        ],
      })
    },
  },
] as const satisfies readonly E2e["workerEntry"][]
