import { FLOW_FEATURE, FLOW_STATUS } from "~/e2e/data/flows"
import type { E2e } from "~/e2e/e2e.types"

export const ANALYTICS_FLOWS = [
  {
    feature: FLOW_FEATURE.ADMIN_PAYMENTS,
    id: "admin-analytics",
    outcome: "An analytics screen shows page views, visits, the sign-up and checkout funnel, retention and churn",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "admin-analytics.spec.ts", title: "the analytics screen shows page views, visits, the funnel, buyer retention and churn" },
      { spec: "admin-analytics.spec.ts", title: "a change of range keeps the analytics screen in place and waits for no script" },
    ],
  },
] as const satisfies readonly E2e["flow"][]
