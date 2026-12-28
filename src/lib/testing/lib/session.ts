import type { QueryClient } from "@tanstack/react-query"
import { getRequest } from "@tanstack/react-start/server"
import { vi } from "vite-plus/test"

import {
  createAuthSessionFixture,
  createMissingAuthSessionResult,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { auth } from "~/src/integrations/better-auth/auth.server"
import type { Auth } from "~/src/integrations/better-auth/auth.types"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

const answerNextRequest = (session: Awaited<ReturnType<typeof auth.api.getSession>>): void => {
  vi.mocked(getRequest).mockReturnValue(new Request(getRequest()))
  vi.spyOn(auth.api, "getSession").mockResolvedValue(session)
}

export const signInAs = (account: Auth["sessionUser"] = {}): void => {
  answerNextRequest(createAuthSessionFixture(account))
}

export const visitAs = (account: Auth["sessionUser"]) => (): void => {
  signInAs(account)
}

export const signOut = (): void => {
  answerNextRequest(createMissingAuthSessionResult())
}

export const openSession = ({
  account,
  queryClient,
}: {
  readonly account?: Auth["sessionUser"]
  readonly queryClient: QueryClient
}): void => {
  const session = account ? createAuthSessionFixture(account) : createMissingAuthSessionResult()

  answerNextRequest(session)
  queryClient.setQueryData(getCurrentSessionQuery.queryKey, session)
}
