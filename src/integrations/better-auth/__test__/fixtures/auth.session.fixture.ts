import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import type { auth } from "~/src/integrations/better-auth/auth.server"
import type { Auth } from "~/src/integrations/better-auth/auth.types"

const FIXTURE_DATE = new Date("2024-01-01T00:00:00.000Z")

export const createMissingAuthSessionResult = (): Auth["sessionResult"] => null

export const createNullableStringNull = (): string | null => null

const FIXTURE_USER_ID = "01900000-0000-7000-8000-000000000001"

const createFixtureUser = ({ role = AUTH.DEFAULT_ROLE, ...overrides }: Auth["sessionUser"]): Auth["session"]["user"] => ({
  banned: false,
  createdAt: FIXTURE_DATE,
  email: "test@example.com",
  emailVerified: true,
  id: FIXTURE_USER_ID,
  name: "Test User",
  role,
  timezone: "Europe/Warsaw",
  twoFactorEnabled: hasPermission({ permission: { admin: ["access"] }, role }),
  updatedAt: FIXTURE_DATE,
  ...overrides,
})

export const createAuthSessionFixture = (overrides: Auth["sessionUser"] = {}): Auth["session"] => {
  const user = createFixtureUser(overrides)

  return {
    session: {
      createdAt: FIXTURE_DATE,
      expiresAt: FIXTURE_DATE,
      id: "01900000-0000-7000-8000-000000000002",
      token: "fixture-session-token",
      updatedAt: FIXTURE_DATE,
      userId: user.id,
    },
    user,
  }
}

export const createAuthUserMutationResult = (overrides: Auth["sessionUser"] = {}): Awaited<ReturnType<typeof auth.api.banUser>> => ({
  user: { ...createFixtureUser(overrides), banned: false, role: overrides.role ?? AUTH.DEFAULT_ROLE },
})
