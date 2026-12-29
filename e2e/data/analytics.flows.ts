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
  {
    feature: FLOW_FEATURE.ADMIN_PAYMENTS,
    id: "admin-analytics-tables-address",
    outcome:
      "Each table of the analytics page that is sorted and on its second page shows the same rows after a reload, from a link opened in a browser without the saved layout and with the back button",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "admin-analytics.spec.ts", title: "the viewed pages table keeps its sorting and page in the address" },
      { spec: "admin-analytics.spec.ts", title: "the traffic sources table keeps its sorting and page in the address" },
      { spec: "admin-analytics.spec.ts", title: "the visitors' countries table keeps its sorting and page in the address" },
      { spec: "admin-analytics.spec.ts", title: "the buyer retention table keeps its sorting and page in the address" },
    ],
  },
] as const satisfies readonly E2e["flow"][]
