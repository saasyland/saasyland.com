import { FLOW_FEATURE, FLOW_STATUS } from "~/e2e/data/flows"
import type { E2e } from "~/e2e/e2e.types"

export const CATALOGUE_FLOWS = [
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "feature-catalogue",
    outcome:
      "A visitor follows Features in the header to the landing page's What's in the box, opens every feature on /features from it and follows a feature to its docs page",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "feature-catalogue.spec.ts",
        title:
          "the header's Features link opens What's in the box, whose link lists every feature on /features, and a feature opens its docs page",
      },
      {
        spec: "feature-catalogue.spec.ts",
        title: "a feature's link to its docs page › loads the docs page and its content while the pointer rests on it, before the click",
      },
      {
        spec: "feature-catalogue.spec.ts",
        title:
          "a feature's link to its docs page › shows the navigation progress at the top of the page while the docs page loads, and removes it once the page is there",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "feature-group-card",
    outcome: "A visitor opens a group's card in What's in the box and lands on that group's section of /features",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: "feature-catalogue.spec.ts", title: "a card in What's in the box opens its group's section of the features page" }],
  },
] as const satisfies readonly E2e["flow"][]
