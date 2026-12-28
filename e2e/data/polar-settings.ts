import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"

import { testEnvironment } from "~/e2e/data/test-environment"
import { e2eZodSchemas } from "~/e2e/e2e.zod"

export const TEST_POLAR = e2eZodSchemas.testPolar.parse(testEnvironment())

export const TEST_PRODUCT_IDS: Readonly<Record<License["select"]["tier"], string>> = {
  [LICENSE.TIER.AGENCY]: TEST_POLAR.POLAR_PRODUCT_ID_AGENCY,
  [LICENSE.TIER.COMPLETE]: TEST_POLAR.POLAR_PRODUCT_ID_COMPLETE,
  [LICENSE.TIER.CORE]: TEST_POLAR.POLAR_PRODUCT_ID_CORE,
}
