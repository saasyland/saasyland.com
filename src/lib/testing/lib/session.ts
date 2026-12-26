import { vi } from "vite-plus/test"

import {
  type SessionFixtureOverrides,
  createAuthSessionFixture,
  createMissingAuthSessionResult,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { auth } from "~/src/integrations/better-auth/auth.server"

export const signInAs = (account: SessionFixtureOverrides = {}): void => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture(account))
}

export const visitAs = (account: SessionFixtureOverrides) => (): void => {
  signInAs(account)
}

export const signOut = (): void => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(createMissingAuthSessionResult())
}
