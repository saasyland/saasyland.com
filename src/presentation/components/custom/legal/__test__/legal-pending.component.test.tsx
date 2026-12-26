import { it } from "vite-plus/test"

import { LegalPending } from "~/src/presentation/components/custom/legal/legal-pending"
import {
  expectMarketingSkeleton,
  stubMarketingObservers,
} from "~/src/presentation/components/custom/page/__test__/fixtures/marketing-pending"

import { ROUTES } from "~/src/routes"

stubMarketingObservers()

it.each([ROUTES.AFFILIATES, ROUTES.LICENCE, ROUTES.PRIVACY, ROUTES.REFUNDS, ROUTES.TERMS, `/de-DE${ROUTES.TERMS}`])(
  "renders the legal page skeleton at %s",
  (path) => {
    expectMarketingSkeleton({ Page: LegalPending, path })
  },
)
