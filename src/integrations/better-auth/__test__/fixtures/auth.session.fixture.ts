import { DEFAULT_ROLE_CODE, hasPermission } from "~/src/integrations/better-auth/auth.access"
import type { auth } from "~/src/integrations/better-auth/auth.server"

const FIXTURE_DATE = new Date("2024-01-01T00:00:00.000Z")

type GetSessionResult = Awaited<ReturnType<typeof auth.api.getSession>>
type SessionResult = NonNullable<GetSessionResult>
type BanUserResult = Awaited<ReturnType<typeof auth.api.banUser>>

export const createMissingAuthSessionResult = (): GetSessionResult => null

export const createNullableStringNull = (): string | null => null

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
  twoFactorEnabled: overrides.twoFactorEnabled ?? hasPermission({ permission: { admin: ["access"] }, role: overrides.role }),
  updatedAt: FIXTURE_DATE,
})

export interface SessionFixtureOverrides extends FixtureUserOverrides {
  readonly userId?: string
}

export const createAuthSessionFixture = (overrides: SessionFixtureOverrides = {}): SessionResult => {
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
