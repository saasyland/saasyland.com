import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"

import type { PageEntry } from "~/e2e/data/pages"

export const POST_EDITOR_PAGES = [{ path: "/admin/blog", role: ROLE_CODES.ADMIN }] as const satisfies readonly PageEntry[]
