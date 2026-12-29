import type { E2e } from "~/e2e/e2e.types"
import { ROUTES } from "~/src/routes"

export const LEGAL_PAGES = [
  { path: ROUTES.PRIVACY },
  { path: ROUTES.TERMS },
  { path: ROUTES.REFUNDS },
  { path: ROUTES.LICENCE },
  { path: ROUTES.AFFILIATES },
] as const satisfies readonly E2e["page"][]
