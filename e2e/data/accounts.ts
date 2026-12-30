import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { ROUTES } from "~/src/routes"

export const TEST_PASSWORD = "WorkerTestPassword123!"
export const BREACHED_PASSWORD = "password1234"
export const BREACHED_SHA1 = "E6B6AFBD6D76BB5D2041542D7D2E3FAC5BB05593"

export const TEST_ADMIN = { email: "admin@example.test", id: "test-admin", name: "Test Admin", role: AUTH.ROLE.ADMIN } as const
export const TEST_CUSTOMER = {
  email: "customer@example.test",
  id: "test-customer",
  name: "Test Customer",
  role: AUTH.ROLE.CUSTOMER,
} as const
export const TEST_ACCOUNTS = [
  { ...TEST_ADMIN, settings: ROUTES.ADMIN.SETTINGS, workspace: ROUTES.ADMIN.INDEX },
  { ...TEST_CUSTOMER, settings: ROUTES.APP.SETTINGS.INDEX, workspace: ROUTES.APP.INDEX },
] as const

export const TEST_TWO_FACTOR_SECRET = "KRSXG5CTMVRXEZLUKRSXG5CTMVRXEZLU"

export const TEST_BACKUP_CODES = ["aB3dE-fG5hJ", "kL7mN-pQ9rS"] as const

export const TWO_FACTOR_TEST_EMAILS: readonly string[] = [TEST_ADMIN.email]
