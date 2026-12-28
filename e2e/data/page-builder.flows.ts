import { FLOW_FEATURE, FLOW_STATUS } from "~/e2e/data/flows"
import type { E2e } from "~/e2e/e2e.types"

const PREVIEW_SPEC = "landing-preview.spec.ts"

export const PAGE_BUILDER_FLOWS = [
  {
    feature: FLOW_FEATURE.ADMIN_LANDING,
    id: "admin-landing-preview",
    outcome:
      "A page of the site frames the landing preview for an admin in a language, and the preview shows the sections and copy of the draft it posts",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: PREVIEW_SPEC,
        title: "a page of the site frames the landing preview in a language for an admin and shows the draft it posts",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_LANDING,
    id: "admin-landing-preview-customer",
    outcome: "A customer who opens the landing preview lands in the workspace",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: PREVIEW_SPEC, title: "a customer who opens the landing preview lands in the workspace instead" }],
  },
  {
    feature: FLOW_FEATURE.ADMIN_LANDING,
    id: "admin-landing-edit",
    outcome: "The admin edits a landing page section, and the public landing page shows the change",
    reason:
      "There is no page designer screen yet, only the landing preview it will frame; the landing page's copy lives in the message files.",
    status: FLOW_STATUS.TO_BUILD,
  },
] as const satisfies readonly E2e["flow"][]
