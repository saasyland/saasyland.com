import { STAFF_PERMISSION, hasPermission } from "~/src/integrations/better-auth/auth.access"
import { DEFAULT_ROLE_CODE } from "~/src/integrations/better-auth/auth.roles"
import type { auth } from "~/src/integrations/better-auth/auth.server"

const FIXTURE_DATE = new Date("2024-01-01T00:00:00.000Z")

type GetSessionResult = Awaited<ReturnType<typeof auth.api.getSession>>
type SessionResult = NonNullable<GetSessionResult>
type BanUserResult = Awaited<ReturnType<typeof auth.api.banUser>>

const readJsonNull = (): null => {
  const value: unknown = JSON.parse("null")

  if (value !== null) {
    throw new Error("Expected JSON null")
  }

  return value
}

export const createMissingAuthSessionResult = (): GetSessionResult => readJsonNull()

export const createNullableStringNull = (): string | null => readJsonNull()

interface FixtureUserOverrides {
  readonly role?: string
  readonly twoFactorEnabled?: boolean
}

const createFixtureUserCore = (overrides: FixtureUserOverrides): Omit<SessionResult["user"], "id"> => ({
  banned: false,
  createdAt: FIXTURE_DATE,
  email: "test@example.com",
  emailVerified: true,
  name: "Test User",
  role: overrides.role ?? DEFAULT_ROLE_CODE,
  timezone: "Europe/Warsaw",
  twoFactorEnabled: overrides.twoFactorEnabled ?? hasPermission({ permission: STAFF_PERMISSION, role: overrides.role }),
  updatedAt: FIXTURE_DATE,
})

export const createAuthSessionFixture = (
  overrides: FixtureUserOverrides & {
    userId?: string
  } = {},
): SessionResult => {
  const userId = overrides.userId ?? "01900000-0000-7000-8000-000000000001"

  return {
    session: {
      createdAt: FIXTURE_DATE,
      expiresAt: FIXTURE_DATE,
      id: "01900000-0000-7000-8000-000000000002",
      token: "fixture-session-token",
      updatedAt: FIXTURE_DATE,
      userId,
    },
    user: {
      ...createFixtureUserCore(overrides),
      id: userId,
    },
  }
}

export const createAuthUserMutationResult = (
  overrides: {
    role?: string
    userId?: string
  } = {},
): BanUserResult => {
  const userId = overrides.userId ?? "01900000-0000-7000-8000-000000000001"
  const user: BanUserResult["user"] = {
    ...createFixtureUserCore(overrides),
    banned: false,
    id: userId,
    role: overrides.role ?? DEFAULT_ROLE_CODE,
  }

  return { user }
}
