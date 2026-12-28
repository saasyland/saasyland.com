import { seedPolarCatalogue } from "~/src/lib/testing/mocks/polar"

import { TEST_CATALOGUE, TEST_CATALOGUE_LICENSE_KEYS } from "~/e2e/data/products"
import { TEST_WORKER_KIND } from "~/e2e/data/worker"
import type { E2e } from "~/e2e/e2e.types"

export const PRODUCTS_TEST_WORKER = [
  {
    kind: TEST_WORKER_KIND.SETUP,

    setup: () => {
      seedPolarCatalogue({ licenseKeyBenefits: TEST_CATALOGUE_LICENSE_KEYS, products: Object.values(TEST_CATALOGUE) })
    },
  },
] as const satisfies readonly E2e["workerEntry"][]
