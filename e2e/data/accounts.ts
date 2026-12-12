import { ROLE_CODES } from "../../src/integrations/better-auth/auth.roles"

export const TEST_PASSWORD = "WorkerTestPassword123!"
export const BREACHED_PASSWORD = "password1234"
export const TEST_ACCOUNTS = [
  { email: "admin@example.test", id: "test-admin", name: "Test Admin", role: ROLE_CODES.ADMIN },
  { email: "customer@example.test", id: "test-customer", name: "Test Customer", role: ROLE_CODES.CUSTOMER },
] as const

export const TEST_TWO_FACTOR_SECRET = "KRSXG5CTMVRXEZLUKRSXG5CTMVRXEZLU"

export const TWO_FACTOR_TEST_EMAILS: readonly string[] = [TEST_ACCOUNTS[0].email]
