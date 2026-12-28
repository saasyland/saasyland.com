import type { E2e } from "~/e2e/e2e.types"
import { ROUTES } from "~/src/routes"

export const CATALOGUE_PAGES = [{ path: ROUTES.FEATURES }, { path: `/pl-PL${ROUTES.FEATURES}` }] as const satisfies readonly E2e["page"][]
