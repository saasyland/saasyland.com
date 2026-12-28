import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import type { E2e } from "~/e2e/e2e.types"

export const POST_EDITOR_PAGES = [{ path: "/admin/blog", role: AUTH.ROLE.ADMIN }] as const satisfies readonly E2e["page"][]
