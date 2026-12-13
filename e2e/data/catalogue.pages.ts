import { ROUTES } from "~/src/routes"
import type { PageEntry } from "~/e2e/data/pages"

export const CATALOGUE_PAGES = [{ path: ROUTES.FEATURES }, { path: `/pl-PL${ROUTES.FEATURES}` }] as const satisfies readonly PageEntry[]
