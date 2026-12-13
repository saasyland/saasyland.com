import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { TEST_ACCOUNTS } from "~/e2e/data/accounts"
import type { PageEntry } from "~/e2e/data/pages"

export const AUTH_PAGES = [
  { path: "/auth/sign-in" },
  { path: "/auth/sign-up" },
  { path: "/auth/forgot-password" },
  { path: "/admin", role: ROLE_CODES.ADMIN },
  { path: "/admin/settings", role: ROLE_CODES.ADMIN },
  { path: "/admin/users/all", role: ROLE_CODES.ADMIN },
  { path: `/admin/users/${TEST_ACCOUNTS[1].id}`, role: ROLE_CODES.ADMIN },
  { path: "/app/settings", role: ROLE_CODES.CUSTOMER },
] as const satisfies readonly PageEntry[]
