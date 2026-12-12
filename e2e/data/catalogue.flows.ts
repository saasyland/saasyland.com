import { FLOW_FEATURE, FLOW_STATUS, type Flow } from "./flows"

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
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "feature-group-card",
    outcome: "A visitor opens a group's card in What's in the box and lands on that group's section of /features",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: "feature-catalogue.spec.ts", title: "a card in What's in the box opens its group's section of the features page" }],
  },
] as const satisfies readonly Flow[]
