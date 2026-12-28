import type { E2e } from "~/e2e/e2e.types"

export const LEGAL_PAGES = [
  { path: "/privacy" },
  { path: "/terms" },
  { path: "/refunds" },
  { path: "/licence" },
  { path: "/affiliates" },
] as const satisfies readonly E2e["page"][]
