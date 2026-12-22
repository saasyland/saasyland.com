import { vi } from "vite-plus/test"

import {
  createAuthSessionFixture,
  createMissingAuthSessionResult,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { auth } from "~/src/integrations/better-auth/auth.server"

import type { User } from "~/src/modules/user/user.types"

type Account = Partial<Pick<User["select"], "role" | "twoFactorEnabled"> & { readonly userId: User["select"]["id"] }>

export const signInAs = (account: Account = {}): void => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture(account))
}

export const visitAs = (account: Account) => (): void => {
  signInAs(account)
}

export const signOut = (): void => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(createMissingAuthSessionResult())
}
