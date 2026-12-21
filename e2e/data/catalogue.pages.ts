import type { PageEntry } from "~/e2e/data/pages"
import { ROUTES } from "~/src/routes"

export const CATALOGUE_PAGES = [{ path: ROUTES.FEATURES }, { path: `/pl-PL${ROUTES.FEATURES}` }] as const satisfies readonly PageEntry[]
