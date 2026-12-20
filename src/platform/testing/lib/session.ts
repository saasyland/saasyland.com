import { vi } from "vite-plus/test"

import {
  createAuthSessionFixture,
  createMissingAuthSessionResult,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { auth } from "~/src/integrations/better-auth/auth.server"

type Account = Parameters<typeof createAuthSessionFixture>[0]

export const signInAs = (account: Account = {}): void => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture(account))
}

export const visitAs = (account: Account) => (): void => {
  signInAs(account)
}

export const signOut = (): void => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(createMissingAuthSessionResult())
}
