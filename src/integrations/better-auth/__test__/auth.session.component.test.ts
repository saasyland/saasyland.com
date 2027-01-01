import { type QueryClient, dehydrate, hydrate, queryOptions } from "@tanstack/react-query"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createFollowedSession } from "~/src/integrations/better-auth/__test__/fixtures/auth.followed-session.fixture"
import {
  createAuthSessionFixture,
  createMissingAuthSessionResult,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { redirectIfSignedIn, requireSignedIn } from "~/src/integrations/better-auth/auth.guards"
import { expireSession, recheckRefusedSession } from "~/src/integrations/better-auth/auth.session"
import type { Auth } from "~/src/integrations/better-auth/auth.types"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { ACCOUNT } from "~/src/modules/account/account.constants"
import { SESSION } from "~/src/modules/session/session.constants"
import { currentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { sessionRequest } from "~/src/lib/testing/lib/session-request"

import { ROUTES } from "~/src/routes"

vi.mock(import("~/src/modules/session/use-cases/get-current-session"), { spy: true })

const PUBLIC_COUNT = 441

const PREVIOUS_SESSIONS = [{ id: "previous-session" }]

const publicCountQuery = queryOptions({ meta: { public: true }, queryFn: () => PUBLIC_COUNT, queryKey: ["public-count"] })

const customer = createAuthSessionFixture()

const anotherCustomer = createAuthSessionFixture({ id: "another-customer" })

const signedOut = createMissingAuthSessionResult()

const open = (queryClient: QueryClient): Pick<Auth["guard"], "cause" | "context" | "location"> => ({
  cause: "enter",
  context: { queryClient },
  location: { publicHref: ROUTES.APP.INDEX },
})

const outliveTheCachedSession = (): void => {
  vi.setSystemTime(Date.now() + SESSION.STALE_TIME_MS + 1)
}

const openSession = async (session: typeof customer | typeof signedOut) => {
  const followed = createFollowedSession()
  followed.queryClient.setQueryData(currentSessionQuery.queryKey, session)
  await followed.queryClient.query(publicCountQuery)
  followed.queryClient.setQueryData(SESSION.QUERY_KEYS.ACTIVE, PREVIOUS_SESSIONS)
  followed.queryClient.getMutationCache().build(followed.queryClient, { mutationKey: ACCOUNT.MUTATION_KEYS.CHANGE_PASSWORD })

  return followed
}

const expectOnlyPublicData = (queryClient: QueryClient): void => {
  expect(queryClient.getQueryData(publicCountQuery.queryKey)).toBe(PUBLIC_COUNT)
  expect(queryClient.getQueryData(SESSION.QUERY_KEYS.ACTIVE)).toBeUndefined()
  expect(queryClient.getMutationCache().getAll()).toHaveLength(0)
}

const expectPageLeftAlone = ({ queryClient, router }: ReturnType<typeof createFollowedSession>): void => {
  expect(queryClient.getQueryData(SESSION.QUERY_KEYS.ACTIVE)).toStrictEqual(PREVIOUS_SESSIONS)
  expect(queryClient.getMutationCache().getAll()).toHaveLength(1)
  expect(router.invalidate).not.toHaveBeenCalled()
  expect(router.clearCache).not.toHaveBeenCalled()
}

beforeEach(() => {
  sessionRequest.mockReset()
  document.documentElement.removeAttribute(SESSION.ATTRIBUTE)
})

describe("the mark of the session on the document", () => {
  it("comes with a session and goes when it ends", () => {
    const { queryClient } = createFollowedSession()
    queryClient.setQueryData(currentSessionQuery.queryKey, customer)

    expect(document.documentElement).toHaveAttribute(SESSION.ATTRIBUTE)

    queryClient.setQueryData(currentSessionQuery.queryKey, signedOut)

    expect(document.documentElement).not.toHaveAttribute(SESSION.ATTRIBUTE)
  })

  it("leaves a page whose HTML already says that the session has ended", () => {
    document.documentElement.setAttribute(SESSION.ATTRIBUTE, "")
    const server = createFollowedSession()
    server.queryClient.setQueryData(currentSessionQuery.queryKey, signedOut)
    document.documentElement.setAttribute(SESSION.ATTRIBUTE, "")

    hydrate(createFollowedSession().queryClient, dehydrate(server.queryClient))

    expect(document.documentElement).not.toHaveAttribute(SESSION.ATTRIBUTE)
  })

  it("stays as the Worker set it while no session has loaded and when its read fails", async () => {
    document.documentElement.setAttribute(SESSION.ATTRIBUTE, "")
    const { queryClient, router } = createFollowedSession()
    const error = new Error("Session service unavailable")
    sessionRequest.mockRejectedValue(error)

    await expect(queryClient.query(currentSessionQuery)).rejects.toBe(error)

    expect(document.documentElement).toHaveAttribute(SESSION.ATTRIBUTE)
    expect(router.invalidate).not.toHaveBeenCalled()
  })
})

describe("the data of an account", () => {
  it("is not watched: no code of the session runs when another query changes", () => {
    const { queryClient } = createFollowedSession()

    expect(queryClient.getQueryCache().hasListeners()).toBe(false)
  })

  it.each([
    { found: customer, name: "a signed-in account" },
    { found: signedOut, name: "no session" },
  ])("stays when the first check of a page finds $name", async ({ found }) => {
    const followed = createFollowedSession()
    const { queryClient } = followed
    queryClient.setQueryData(SESSION.QUERY_KEYS.ACTIVE, PREVIOUS_SESSIONS)
    queryClient.getMutationCache().build(queryClient, { mutationKey: ACCOUNT.MUTATION_KEYS.CHANGE_PASSWORD })
    sessionRequest.mockResolvedValue(found)
    await queryClient.query(currentSessionQuery)

    expectPageLeftAlone(followed)
  })

  it.each([
    { after: customer, before: signedOut, name: "a guest signs in" },
    { after: signedOut, before: customer, name: "the session ends" },
    { after: anotherCustomer, before: customer, name: "another account signs in" },
    { after: createAuthSessionFixture({ role: AUTH.ROLE.EDITOR }), before: customer, name: "the account gets another role" },
  ])("goes when $name, the guards run again and the page that was left is forgotten after them", async ({ after, before }) => {
    const { queryClient, router } = await openSession(before)
    queryClient.setQueryData(currentSessionQuery.queryKey, after)

    expectOnlyPublicData(queryClient)

    expect(queryClient.getQueryData(currentSessionQuery.queryKey)).toStrictEqual(after)

    await vi.waitFor(() => {
      expect(router.clearCache).toHaveBeenCalledOnce()
    })

    expect(router.invalidate).toHaveBeenCalledOnce()
    expect(router.clearCache).toHaveBeenCalledAfter(router.invalidate)
  })

  it.each([{ name: "Ada Lovelace" }, { emailVerified: false }, { twoFactorEnabled: true }])(
    "stays when the same account has new data: %o",
    async (changed) => {
      const followed = await openSession(customer)
      followed.queryClient.setQueryData(currentSessionQuery.queryKey, createAuthSessionFixture(changed))

      expectPageLeftAlone(followed)
    },
  )

  it("goes again for every later account, also after the data of the first one was removed", async () => {
    const { queryClient, router } = await openSession(customer)
    queryClient.setQueryData(currentSessionQuery.queryKey, signedOut)
    queryClient.setQueryData(SESSION.QUERY_KEYS.ACTIVE, PREVIOUS_SESSIONS)
    queryClient.setQueryData(currentSessionQuery.queryKey, anotherCustomer)

    expectOnlyPublicData(queryClient)
    await vi.waitFor(() => {
      expect(router.invalidate).toHaveBeenCalledTimes(2)
    })
  })

  it("belongs to the account the server found on a server-rendered page", async () => {
    const server = await openSession(customer)
    const { queryClient } = createFollowedSession()
    hydrate(queryClient, dehydrate(server.queryClient))

    expect(queryClient.getQueryData(SESSION.QUERY_KEYS.ACTIVE)).toStrictEqual(PREVIOUS_SESSIONS)

    queryClient.setQueryData(currentSessionQuery.queryKey, anotherCustomer)

    expect(queryClient.getQueryData(SESSION.QUERY_KEYS.ACTIVE)).toBeUndefined()
  })
})

describe("a guard after a change of account", () => {
  it("goes on only once the data of the account before is gone, so no loader can read it", async () => {
    const { queryClient } = await openSession(customer)
    sessionRequest.mockResolvedValue(anotherCustomer)
    await expireSession(queryClient)

    await expect(requireSignedIn(open(queryClient))).resolves.toStrictEqual({
      session: anotherCustomer,
      timeZone: anotherCustomer.user.timezone,
    })

    expectOnlyPublicData(queryClient)
  })

  it("sends the visitor to sign in before the routes reload, so the notice that the session ended is not lost", async () => {
    const { queryClient, router } = await openSession(customer)
    sessionRequest.mockResolvedValue(signedOut)
    await expireSession(queryClient)

    await expect(requireSignedIn(open(queryClient))).rejects.toHaveProperty("options.search.error", ERROR_CODES.SESSION_EXPIRED.code)
    expect(router.invalidate).not.toHaveBeenCalled()

    await vi.waitFor(() => {
      expect(router.invalidate).toHaveBeenCalledOnce()
    })
  })

  it("never joins a read of the session that started before the sign-out", async () => {
    const { queryClient } = await openSession(customer)
    const beforeSignOut = Promise.withResolvers<typeof customer>()
    sessionRequest.mockReturnValueOnce(beforeSignOut.promise)
    outliveTheCachedSession()
    await requireSignedIn(open(queryClient))

    sessionRequest.mockResolvedValue(signedOut)
    await expireSession(queryClient)
    const guest = redirectIfSignedIn(open(queryClient))
    beforeSignOut.resolve(customer)

    await expect(guest).resolves.toBeUndefined()
    expect(sessionRequest).toHaveBeenCalledTimes(2)
    expect(queryClient.getQueryData(currentSessionQuery.queryKey)).toBeNull()
  })
})

describe("the background check of a stale cached session", () => {
  it("runs the guards again when it finds that the session ended, and they send the visitor to sign in with the expired notice", async () => {
    const { queryClient, router } = await openSession(customer)
    sessionRequest.mockResolvedValue(signedOut)
    outliveTheCachedSession()
    await requireSignedIn(open(queryClient))
    await vi.waitFor(() => {
      expect(router.invalidate).toHaveBeenCalledOnce()
    })

    await expect(requireSignedIn({ ...open(queryClient), cause: "stay" })).rejects.toHaveProperty(
      "options",
      expect.objectContaining({
        search: { error: ERROR_CODES.SESSION_EXPIRED.code, redirect: ROUTES.APP.INDEX },
        to: ROUTES.AUTH.SIGN_IN,
      }),
    )
  })

  it("leaves the page alone when it finds the same session, or when its request fails", async () => {
    const followed = await openSession(customer)
    sessionRequest.mockResolvedValueOnce(customer).mockRejectedValueOnce(new Error("Session service unavailable"))
    outliveTheCachedSession()
    await requireSignedIn(open(followed.queryClient))
    await vi.waitFor(() => {
      expect(followed.queryClient.isFetching()).toBe(0)
    })
    outliveTheCachedSession()
    await requireSignedIn(open(followed.queryClient))
    await vi.waitFor(() => {
      expect(followed.queryClient.getQueryState(currentSessionQuery.queryKey)).toHaveProperty("status", "error")
    })

    expect(sessionRequest).toHaveBeenCalledTimes(2)

    expectPageLeftAlone(followed)
  })
})

const administrator = createAuthSessionFixture({ role: AUTH.ROLE.ADMIN })

const BROWSER = { isServer: false }

const refuse = async ({ code, queryClient, router = BROWSER }: { code: string; queryClient: QueryClient; router?: typeof BROWSER }) => {
  await recheckRefusedSession({ error: new Error(code), queryClient, router })
  await vi.waitFor(() => {
    expect(queryClient.isFetching()).toBe(0)
  })
}

describe("a refusal of the server", () => {
  it.each([
    { found: signedOut, name: "the session has ended" },
    { found: customer, name: "the account lost its role" },
  ])("reads the session again and runs the guards on it, because $name", async ({ found }) => {
    const { queryClient, router } = await openSession(administrator)
    sessionRequest.mockResolvedValue(found)
    await refuse({ code: ERROR_CODES.UNAUTHORIZED.code, queryClient })
    await vi.waitFor(() => {
      expect(router.invalidate).toHaveBeenCalledOnce()
    })

    expectOnlyPublicData(queryClient)

    expect(queryClient.getQueryData(currentSessionQuery.queryKey)).toStrictEqual(found)
  })

  it("leaves the page alone when the session is unchanged, so a refusal can never loop", async () => {
    const followed = await openSession(administrator)
    sessionRequest.mockResolvedValue(administrator)
    await refuse({ code: ERROR_CODES.FORBIDDEN.code, queryClient: followed.queryClient })
    await requireSignedIn(open(followed.queryClient))

    expect(sessionRequest).toHaveBeenCalledOnce()

    expectPageLeftAlone(followed)
  })

  it("gives a guard that is already reading the session the new answer, never the session of before the refusal", async () => {
    const { queryClient } = await openSession(customer)
    const beforeRefusal = Promise.withResolvers<typeof signedOut>()
    sessionRequest.mockReturnValueOnce(beforeRefusal.promise).mockResolvedValue(signedOut)
    await expireSession(queryClient)
    const guest = redirectIfSignedIn(open(queryClient))

    await refuse({ code: ERROR_CODES.UNAUTHORIZED.code, queryClient })

    await expect(guest).resolves.toBeUndefined()
  })

  it("keeps the session the page has when reading it again fails", async () => {
    const followed = await openSession(administrator)
    sessionRequest.mockRejectedValue(new Error("Session service unavailable"))
    await refuse({ code: ERROR_CODES.UNAUTHORIZED.code, queryClient: followed.queryClient })

    expect(followed.queryClient.getQueryData(currentSessionQuery.queryKey)).toBe(administrator)

    expectPageLeftAlone(followed)
  })

  it.each([
    { code: ERROR_CODES.INTERNAL_ERROR.code, name: "every other error", router: BROWSER },
    {
      code: ERROR_CODES.UNAUTHORIZED.code,
      name: "a refusal on the server, whose guards have just read the session",
      router: { isServer: true },
    },
  ])("does not follow $name", async ({ code, router }) => {
    const followed = await openSession(administrator)
    await refuse({ code, queryClient: followed.queryClient, router })

    expect(sessionRequest).not.toHaveBeenCalled()

    expectPageLeftAlone(followed)
  })
})
