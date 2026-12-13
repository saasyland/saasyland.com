import type { PageEntry } from "~/e2e/data/pages"

export const LEGAL_PAGES = [
  { path: "/privacy" },
  { path: "/terms" },
  { path: "/refunds" },
  { path: "/licence" },
  { path: "/affiliates" },
] as const satisfies readonly PageEntry[]
