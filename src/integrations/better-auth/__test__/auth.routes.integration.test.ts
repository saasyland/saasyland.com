import { QueryClient, dehydrate, hydrate, queryOptions } from "@tanstack/react-query"
import type { AnyRouteMatch } from "@tanstack/react-router"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import {
  recheckRefusedSession,
  recordUserDataOwner,
  redirectAfterAuth,
  redirectIfSignedIn,
  requireAdmin,
  requirePermission,
  requireSignedIn,
  requireStaffTwoFactorSetup,
  rerouteRevalidatedSession,
} from "~/src/integrations/better-auth/auth.routes"
import type { Auth } from "~/src/integrations/better-auth/auth.types"
import { resolveLocale } from "~/src/integrations/use-intl/i18n.middleware"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { ACCOUNT } from "~/src/modules/account/account.constants"
import { SESSION } from "~/src/modules/session/session.constants"
import { getCurrentSessionQuery, recheckSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { present } from "~/src/lib/testing/lib/present"
import { sessionRequest } from "~/src/lib/testing/lib/session-request"

import { ROUTES } from "~/src/routes"

vi.mock(import("~/src/modules/session/use-cases/get-current-session"), { spy: true })

const trackedQueryClient = (): QueryClient => {
  const queryClient = new QueryClient()
  queryClient.getQueryCache().subscribe(() => {
    recordUserDataOwner({ queryClient })
  })

  return queryClient
}
const routeContext = (queryClient = trackedQueryClient()) => ({ context: { queryClient } })
const protectedPageContext = ({
  cause = "enter",
  publicHref = ROUTES.APP.INDEX,
}: { readonly cause?: AnyRouteMatch["cause"]; readonly publicHref?: string } = {}) => ({
  ...routeContext(),
  cause,
  location: { publicHref },
})
const authPageContext = (search: Auth["authSearch"] = {}) => ({ ...routeContext(), search })

beforeEach(() => {
  sessionRequest.mockReset()
  vi.mocked(present(recheckSessionQuery.queryFn))
    .mockReset()
    .mockImplementation((context) => sessionRequest({ ...context, queryKey: getCurrentSessionQuery.queryKey }))
})

const outliveTheCachedSession = (): void => {
  vi.setSystemTime(Date.now() + SESSION.STALE_TIME_MS + 1)
}
const session = (role: Auth["role"]) => sessionRequest.mockResolvedValue(createAuthSessionFixture({ role }))
const signedOut = () => sessionRequest.mockResolvedValue(null)

describe("route authorization and locale handling", () => {
  it("redirects a signed-out callback to sign-in", async () => {
    signedOut()

    await expect(redirectAfterAuth(authPageContext())).rejects.toHaveProperty("options.to", ROUTES.AUTH.SIGN_IN)
  })

  it("redirects an admin callback to the admin area", async () => {
    session(AUTH.ROLE.ADMIN)

    await expect(redirectAfterAuth(authPageContext())).rejects.toHaveProperty("options.to", ROUTES.ADMIN.INDEX)
  })

  it("redirects a customer callback to the app area", async () => {
    session(AUTH.ROLE.CUSTOMER)

    await expect(redirectAfterAuth(authPageContext())).rejects.toHaveProperty("options.to", ROUTES.APP.INDEX)
  })

  it("protects app routes", async () => {
    signedOut()

    await expect(requireSignedIn(protectedPageContext())).rejects.toHaveProperty("options.to", ROUTES.AUTH.SIGN_IN)
  })

  it("protects admin routes", async () => {
    signedOut()

    await expect(requireAdmin(protectedPageContext())).rejects.toHaveProperty("options.to", ROUTES.AUTH.SIGN_IN)
  })

  it("redirects customers out of the admin area", async () => {
    session(AUTH.ROLE.CUSTOMER)

    await expect(requireAdmin(protectedPageContext())).rejects.toHaveProperty("options.to", ROUTES.APP.INDEX)
  })

  it.each([AUTH.ROLE.ADMIN, AUTH.ROLE.EDITOR])(
    "sends a %s without two-factor authentication to the two-factor step, keeping the page they opened",
    async (role) => {
      sessionRequest.mockResolvedValue(createAuthSessionFixture({ role, twoFactorEnabled: false }))

      await expect(requireAdmin(protectedPageContext({ publicHref: ROUTES.ADMIN.USERS.ALL }))).rejects.toHaveProperty(
        "options",
        expect.objectContaining({ replace: true, search: { redirect: ROUTES.ADMIN.USERS.ALL }, to: ROUTES.AUTH.TWO_FACTOR_SETUP }),
      )
    },
  )

  it("allows admins and supplies the route session", async () => {
    session(AUTH.ROLE.ADMIN)

    await expect(requireAdmin(protectedPageContext())).resolves.toHaveProperty("session.user.role", "admin")
  })

  it("allows signed-out visitors on guest routes", async () => {
    signedOut()

    await expect(redirectIfSignedIn(authPageContext())).resolves.toBeUndefined()
  })

  it.each([
    [AUTH.ROLE.ADMIN, ROUTES.ADMIN.INDEX],
    [AUTH.ROLE.CUSTOMER, ROUTES.APP.INDEX],
  ] as const)("redirects signed-in %s away from guest routes", async (role, to) => {
    session(role)

    await expect(redirectIfSignedIn(authPageContext())).rejects.toHaveProperty("options", expect.objectContaining({ replace: true, to }))
  })
})

describe("route guards over the cached session", () => {
  it("admits navigations on the cached session while it is fresh, without asking the server again", async () => {
    const context = protectedPageContext()
    session(AUTH.ROLE.ADMIN)
    await requireAdmin(context)
    await requireAdmin(context)
    await requireAdmin(context)

    expect(sessionRequest).toHaveBeenCalledOnce()
  })

  it("admits a navigation on a stale cached session while it rechecks it, and rejects the next one after revocation", async () => {
    const context = protectedPageContext()
    session(AUTH.ROLE.ADMIN)
    await requireAdmin(context)
    signedOut()
    outliveTheCachedSession()

    await expect(requireAdmin(context)).resolves.toHaveProperty("session.user.role", AUTH.ROLE.ADMIN)

    await vi.waitFor(() => {
      expect(context.context.queryClient.getQueryData(getCurrentSessionQuery.queryKey)).toBeNull()
    })

    await expect(requireAdmin(context)).rejects.toHaveProperty("options.to", ROUTES.AUTH.SIGN_IN)
    expect(sessionRequest).toHaveBeenCalledTimes(2)
  })

  it("tells a visitor moving within the workspace that the session ended after another check already emptied the cached session", async () => {
    const context = protectedPageContext({ cause: "stay", publicHref: ROUTES.APP.SETTINGS.INDEX })
    context.context.queryClient.setQueryData(getCurrentSessionQuery.queryKey, null)

    await expect(requireSignedIn(context)).rejects.toHaveProperty(
      "options",
      expect.objectContaining({
        search: { error: ERROR_CODES.SESSION_EXPIRED.code, redirect: ROUTES.APP.SETTINGS.INDEX },
        to: ROUTES.AUTH.SIGN_IN,
      }),
    )
    expect(sessionRequest).not.toHaveBeenCalled()
  })

  it("rechecks a stale admin role in the background and sends the next navigation of a former admin to the workspace", async () => {
    const context = protectedPageContext()
    session(AUTH.ROLE.ADMIN)
    await requireAdmin(context)
    session(AUTH.ROLE.CUSTOMER)
    outliveTheCachedSession()
    await requireAdmin(context)
    await vi.waitFor(() => {
      expect(context.context.queryClient.getQueryData(getCurrentSessionQuery.queryKey)).toHaveProperty("user.role", AUTH.ROLE.CUSTOMER)
    })

    await expect(requireAdmin(context)).rejects.toHaveProperty("options.to", ROUTES.APP.INDEX)
  })

  it("shares an in-flight session check and caches it for page consumers", async () => {
    const context = protectedPageContext()
    const currentSession = createAuthSessionFixture()
    const admitted = { session: currentSession, timeZone: currentSession.user.timezone }
    const pending = Promise.withResolvers<typeof currentSession>()
    sessionRequest.mockReturnValue(pending.promise)
    const checks = Promise.all([requireSignedIn(context), requireSignedIn(context)])
    pending.resolve(currentSession)

    await expect(checks).resolves.toStrictEqual([admitted, admitted])
    expect(sessionRequest).toHaveBeenCalledOnce()
    expect(context.context.queryClient.getQueryData(getCurrentSessionQuery.queryKey)).toStrictEqual(currentSession)
  })

  it("rechecks the session after a sign-in even while the cached one is fresh", async () => {
    const context = authPageContext()
    signedOut()
    await redirectIfSignedIn(context)
    session(AUTH.ROLE.CUSTOMER)

    await expect(redirectAfterAuth(context)).rejects.toHaveProperty("options.to", ROUTES.APP.INDEX)
    expect(sessionRequest).toHaveBeenCalledTimes(2)
  })

  it("keeps server failures as errors instead of granting access or looping through sign-in", async () => {
    const error = new Error("Session service unavailable")
    sessionRequest.mockRejectedValue(error)

    await expect(requireSignedIn(protectedPageContext())).rejects.toBe(error)
    expect(sessionRequest).toHaveBeenCalledOnce()
  })

  it("allows unprefixed app paths through locale handling before their route guard", () => {
    expect(resolveLocale(new Request("http://localhost/app"))).toStrictEqual({})
  })

  it("does not treat unknown prefixes as locales", () => {
    expect(resolveLocale(new Request("http://localhost/xx/admin"))).toStrictEqual({})
  })

  it("canonicalizes existing short locale links before routing", () => {
    expect(resolveLocale(new Request("http://localhost/pl/docs")).redirect?.headers.get("location")).toBe("http://localhost/pl-PL/docs")
  })
})

const anotherAccount = () => createAuthSessionFixture({ id: "another-customer" })

const fetchSessionElsewhere = async (queryClient: QueryClient): Promise<void> => {
  await queryClient.query({ ...getCurrentSessionQuery, staleTime: 0 })
}

const PUBLIC_COUNT = 441

const publicCountQuery = queryOptions({ meta: { public: true }, queryFn: () => PUBLIC_COUNT, queryKey: ["public-count"] })

const fillCache = async (queryClient: QueryClient): Promise<void> => {
  await queryClient.query(publicCountQuery)
  queryClient.setQueryData(SESSION.QUERY_KEYS.ACTIVE, [{ id: "previous-session" }])
  queryClient.getMutationCache().build(queryClient, { mutationKey: ACCOUNT.MUTATION_KEYS.CHANGE_PASSWORD })
}

const expectOnlyPublicData = (queryClient: QueryClient): void => {
  expect(queryClient.getQueryData(publicCountQuery.queryKey)).toBe(PUBLIC_COUNT)
  expect(queryClient.getQueryData(SESSION.QUERY_KEYS.ACTIVE)).toBeUndefined()
  expect(queryClient.getMutationCache().getAll()).toHaveLength(0)
}

const expectDataKept = (queryClient: QueryClient): void => {
  expect(queryClient.getQueryData(publicCountQuery.queryKey)).toBe(PUBLIC_COUNT)
  expect(queryClient.getQueryData(SESSION.QUERY_KEYS.ACTIVE)).toStrictEqual([{ id: "previous-session" }])
  expect(queryClient.getMutationCache().getAll()).toHaveLength(1)
}

describe("cached data when the visitor changes", () => {
  it("keeps what a page loaded before its first session check when that check finds a signed-in account", async () => {
    const context = protectedPageContext()
    await fillCache(context.context.queryClient)
    session(AUTH.ROLE.CUSTOMER)
    await requireSignedIn(context)
    expectDataKept(context.context.queryClient)
  })

  it("keeps what a guest's page loaded when its first session check finds no session", async () => {
    const context = authPageContext()
    await fillCache(context.context.queryClient)
    signedOut()
    await redirectIfSignedIn(context)
    expectDataKept(context.context.queryClient)
  })

  it("keeps the data of a page whose session check another component started first", async () => {
    const context = protectedPageContext()
    const { queryClient } = context.context
    await fillCache(queryClient)
    const pending = Promise.withResolvers<ReturnType<typeof createAuthSessionFixture>>()
    sessionRequest.mockReturnValue(pending.promise)
    const elsewhere = fetchSessionElsewhere(queryClient)
    const guarded = requireSignedIn(context)
    pending.resolve(createAuthSessionFixture())
    await Promise.all([elsewhere, guarded])
    expectDataKept(queryClient)

    expect(sessionRequest).toHaveBeenCalledOnce()
  })

  it("removes what a guest loaded and keeps public data when the guest signs in", async () => {
    const context = authPageContext()
    signedOut()
    await redirectIfSignedIn(context)
    await fillCache(context.context.queryClient)
    session(AUTH.ROLE.CUSTOMER)

    await expect(redirectAfterAuth(context)).rejects.toHaveProperty("options.to", ROUTES.APP.INDEX)

    expectOnlyPublicData(context.context.queryClient)
  })

  it("removes the account's data and keeps public data when its session ends", async () => {
    const context = protectedPageContext()
    session(AUTH.ROLE.CUSTOMER)
    await requireSignedIn(context)
    await fillCache(context.context.queryClient)
    signedOut()
    outliveTheCachedSession()
    await requireSignedIn(context)
    await vi.waitFor(() => {
      expect(context.context.queryClient.getQueryData(getCurrentSessionQuery.queryKey)).toBeNull()
    })

    await expect(requireSignedIn(context)).rejects.toHaveProperty("options.to", ROUTES.AUTH.SIGN_IN)

    expectOnlyPublicData(context.context.queryClient)
  })
})

describe("cached data when another account signs in", () => {
  it("removes the previous account's data and keeps public data when another account signs in", async () => {
    const context = protectedPageContext()
    session(AUTH.ROLE.CUSTOMER)
    await requireSignedIn(context)
    await fillCache(context.context.queryClient)
    const nextSession = anotherAccount()
    sessionRequest.mockResolvedValue(nextSession)
    outliveTheCachedSession()
    await requireSignedIn(context)
    await vi.waitFor(() => {
      expect(context.context.queryClient.getQueryData(getCurrentSessionQuery.queryKey)).toStrictEqual(nextSession)
    })

    await expect(requireSignedIn(context)).resolves.toStrictEqual({ session: nextSession, timeZone: nextSession.user.timezone })

    expectOnlyPublicData(context.context.queryClient)
  })

  it("removes the previous account's data at the next check when a component fetched the session again and found another account", async () => {
    const context = protectedPageContext()
    const { queryClient } = context.context
    session(AUTH.ROLE.CUSTOMER)
    await requireSignedIn(context)
    await fillCache(queryClient)
    const nextSession = anotherAccount()
    sessionRequest.mockResolvedValue(nextSession)
    await fetchSessionElsewhere(queryClient)

    await expect(requireSignedIn(context)).resolves.toStrictEqual({ session: nextSession, timeZone: nextSession.user.timezone })

    expectOnlyPublicData(queryClient)

    expect(sessionRequest).toHaveBeenCalledTimes(2)
  })

  it("removes the previous account's data when the cached session was dropped before another account signed in", async () => {
    const context = protectedPageContext()
    const { queryClient } = context.context
    session(AUTH.ROLE.CUSTOMER)
    await requireSignedIn(context)
    await fillCache(queryClient)
    queryClient.removeQueries({ exact: true, queryKey: getCurrentSessionQuery.queryKey })
    sessionRequest.mockResolvedValue(anotherAccount())
    await requireSignedIn(context)
    expectOnlyPublicData(queryClient)
  })

  it("keeps the account's data when a recheck finds the same account", async () => {
    const context = protectedPageContext()
    session(AUTH.ROLE.CUSTOMER)
    await requireSignedIn(context)
    await fillCache(context.context.queryClient)
    outliveTheCachedSession()
    await requireSignedIn(context)
    expectDataKept(context.context.queryClient)

    expect(sessionRequest).toHaveBeenCalledTimes(2)
  })

  it("treats the data of a server-rendered page as the account the server found, in the browser that receives it", async () => {
    const server = protectedPageContext()
    session(AUTH.ROLE.CUSTOMER)
    await requireSignedIn(server)
    await fillCache(server.context.queryClient)
    const browser = protectedPageContext()
    hydrate(browser.context.queryClient, dehydrate(server.context.queryClient))
    sessionRequest.mockResolvedValue(anotherAccount())
    await fetchSessionElsewhere(browser.context.queryClient)
    await requireSignedIn(browser)

    expect(browser.context.queryClient.getQueryData(SESSION.QUERY_KEYS.ACTIVE)).toBeUndefined()
  })

  it("clears the data at the first check when nothing records whose it is", async () => {
    const context = routeContext(new QueryClient())
    await fillCache(context.context.queryClient)
    session(AUTH.ROLE.CUSTOMER)
    await requireSignedIn({ ...context, cause: "enter", location: { publicHref: ROUTES.APP.INDEX } })
    expectOnlyPublicData(context.context.queryClient)
  })
})

describe("return path through authentication", () => {
  it("sends a signed-out visitor to sign-in with the page they asked for as the return path", async () => {
    signedOut()

    await expect(requireSignedIn(protectedPageContext({ publicHref: "/pl-PL/app/settings" }))).rejects.toHaveProperty(
      "options",
      expect.objectContaining({ search: { redirect: "/pl-PL/app/settings" }, to: ROUTES.AUTH.SIGN_IN }),
    )
  })

  it("returns a signed-in visitor from a guest page to the return path instead of the workspace", async () => {
    session(AUTH.ROLE.CUSTOMER)

    await expect(redirectIfSignedIn(authPageContext({ redirect: "/pl-PL/app/settings" }))).rejects.toHaveProperty(
      "options",
      expect.objectContaining({ href: "/pl-PL/app/settings", replace: true }),
    )
  })

  it("continues a callback to the return path", async () => {
    session(AUTH.ROLE.ADMIN)

    await expect(redirectAfterAuth(authPageContext({ redirect: ROUTES.ADMIN.USERS.ALL }))).rejects.toHaveProperty(
      "options",
      expect.objectContaining({ href: ROUTES.ADMIN.USERS.ALL, replace: true }),
    )
  })

  it("keeps the return path when a signed-out callback goes back to sign-in", async () => {
    signedOut()

    await expect(redirectAfterAuth(authPageContext({ redirect: ROUTES.APP.SETTINGS.INDEX }))).rejects.toHaveProperty(
      "options",
      expect.objectContaining({ search: { redirect: ROUTES.APP.SETTINGS.INDEX }, to: ROUTES.AUTH.SIGN_IN }),
    )
  })
})

const guardedRouter = () => ({ invalidate: vi.fn<() => Promise<void>>().mockResolvedValue(undefined), isServer: false })

const signedInContext = async (role: Auth["role"]) => {
  const context = protectedPageContext({ publicHref: ROUTES.ADMIN.COURSES.INDEX })
  session(role)
  await requireSignedIn(context)

  return context
}

const watchRevalidation = ({
  queryClient,
  router,
}: {
  readonly queryClient: QueryClient
  readonly router: ReturnType<typeof guardedRouter>
}): void => {
  queryClient.getQueryCache().subscribe(() => {
    rerouteRevalidatedSession({ queryClient, router })
  })
}

describe("the background check of a stale cached session", () => {
  it("runs the guards again when it finds that the session ended, and they send the visitor to sign in with the expired notice", async () => {
    const context = await signedInContext(AUTH.ROLE.CUSTOMER)
    const watched = guardedRouter()
    watchRevalidation({ queryClient: context.context.queryClient, router: watched })
    signedOut()
    outliveTheCachedSession()
    await requireSignedIn(context)
    await vi.waitFor(() => {
      expect(watched.invalidate).toHaveBeenCalledOnce()
    })

    await expect(requireSignedIn({ ...context, cause: "stay" })).rejects.toHaveProperty(
      "options",
      expect.objectContaining({
        search: { error: ERROR_CODES.SESSION_EXPIRED.code, redirect: ROUTES.ADMIN.COURSES.INDEX },
        to: ROUTES.AUTH.SIGN_IN,
      }),
    )
  })

  it("runs the guards again when it finds another account, which loses the previous account's data", async () => {
    const context = await signedInContext(AUTH.ROLE.CUSTOMER)
    const { queryClient } = context.context
    queryClient.setQueryData(SESSION.QUERY_KEYS.ACTIVE, [{ id: "previous-session" }])
    const watched = guardedRouter()
    watchRevalidation({ queryClient, router: watched })
    const nextSession = anotherAccount()
    sessionRequest.mockResolvedValue(nextSession)
    outliveTheCachedSession()
    await requireSignedIn(context)
    await vi.waitFor(() => {
      expect(watched.invalidate).toHaveBeenCalledOnce()
    })

    await expect(requireSignedIn(context)).resolves.toStrictEqual({ session: nextSession, timeZone: nextSession.user.timezone })
    expect(queryClient.getQueryData(SESSION.QUERY_KEYS.ACTIVE)).toBeUndefined()
  })

  it("leaves the page alone when it finds the same session, or when its request fails", async () => {
    const context = await signedInContext(AUTH.ROLE.CUSTOMER)
    const watched = guardedRouter()
    watchRevalidation({ queryClient: context.context.queryClient, router: watched })
    outliveTheCachedSession()
    await requireSignedIn(context)
    await vi.waitFor(() => {
      expect(sessionRequest).toHaveBeenCalledTimes(2)
    })
    sessionRequest.mockRejectedValue(new Error("Session service unavailable"))
    vi.setSystemTime(Date.now() + 2 * (SESSION.STALE_TIME_MS + 1))
    await requireSignedIn(context)
    await vi.waitFor(() => {
      expect(sessionRequest).toHaveBeenCalledTimes(3)
    })

    expect(watched.invalidate).not.toHaveBeenCalled()
  })

  it("is not left to the background when a link is preloaded: the preload reads the session first, so the click finds it ended", async () => {
    const context = await signedInContext(AUTH.ROLE.CUSTOMER)
    signedOut()
    outliveTheCachedSession()

    await expect(requireSignedIn({ ...context, preload: true })).rejects.toHaveProperty("options.to", ROUTES.AUTH.SIGN_IN)
    expect(context.context.queryClient.getQueryData(getCurrentSessionQuery.queryKey)).toBeNull()
  })

  it("does nothing on the server, where every request starts without a cached session", async () => {
    const context = await signedInContext(AUTH.ROLE.CUSTOMER)
    const server = { ...guardedRouter(), isServer: true }
    watchRevalidation({ queryClient: context.context.queryClient, router: server })
    signedOut()
    outliveTheCachedSession()
    await requireSignedIn(context)
    await vi.waitFor(() => {
      expect(sessionRequest).toHaveBeenCalledTimes(2)
    })

    expect(server.invalidate).not.toHaveBeenCalled()
  })
})

describe("a server function that refuses the cached session", () => {
  it("runs the guards again when the session has ended, and they send the visitor to sign in with the expired notice", async () => {
    const context = await signedInContext(AUTH.ROLE.ADMIN)
    const { queryClient } = context.context
    queryClient.setQueryData(SESSION.QUERY_KEYS.ACTIVE, [{ id: "previous-session" }])
    const watched = guardedRouter()
    signedOut()
    await recheckRefusedSession({ error: new Error(ERROR_CODES.UNAUTHORIZED.code), queryClient, router: watched })

    expect(watched.invalidate).toHaveBeenCalledOnce()
    await expect(requireAdmin(context)).rejects.toHaveProperty(
      "options",
      expect.objectContaining({
        search: { error: ERROR_CODES.SESSION_EXPIRED.code, redirect: ROUTES.ADMIN.COURSES.INDEX },
        to: ROUTES.AUTH.SIGN_IN,
      }),
    )
    expect(queryClient.getQueryData(SESSION.QUERY_KEYS.ACTIVE)).toBeUndefined()
  })

  it("runs the guards again when the account lost the role a page needs", async () => {
    const context = await signedInContext(AUTH.ROLE.ADMIN)
    const watched = guardedRouter()
    session(AUTH.ROLE.CUSTOMER)
    await recheckRefusedSession({ error: new Error(ERROR_CODES.FORBIDDEN.code), queryClient: context.context.queryClient, router: watched })

    expect(watched.invalidate).toHaveBeenCalledOnce()
    await expect(requireAdmin(context)).rejects.toHaveProperty("options.to", ROUTES.APP.INDEX)
  })

  it("leaves the page alone when the session is unchanged, so a refusal can never loop", async () => {
    const context = await signedInContext(AUTH.ROLE.ADMIN)
    const watched = guardedRouter()
    await recheckRefusedSession({ error: new Error(ERROR_CODES.FORBIDDEN.code), queryClient: context.context.queryClient, router: watched })

    expect(sessionRequest).toHaveBeenCalledTimes(2)
    expect(watched.invalidate).not.toHaveBeenCalled()

    await requireAdmin(context)

    expect(sessionRequest).toHaveBeenCalledTimes(2)
  })

  it("keeps the session the page has when the recheck itself fails", async () => {
    const context = await signedInContext(AUTH.ROLE.ADMIN)
    const watched = guardedRouter()
    sessionRequest.mockRejectedValue(new Error("Session service unavailable"))
    await recheckRefusedSession({
      error: new Error(ERROR_CODES.UNAUTHORIZED.code),
      queryClient: context.context.queryClient,
      router: watched,
    })

    expect(watched.invalidate).not.toHaveBeenCalled()
    await expect(requireAdmin(context)).resolves.toHaveProperty("session.user.role", AUTH.ROLE.ADMIN)
  })

  it("ignores every other error", async () => {
    const context = await signedInContext(AUTH.ROLE.ADMIN)
    const watched = guardedRouter()
    await recheckRefusedSession({
      error: new Error(ERROR_CODES.INTERNAL_ERROR.code),
      queryClient: context.context.queryClient,
      router: watched,
    })

    expect(sessionRequest).toHaveBeenCalledOnce()
    expect(watched.invalidate).not.toHaveBeenCalled()
  })

  it("does nothing while rendering on the server, where the guards have just checked the session", async () => {
    const context = await signedInContext(AUTH.ROLE.ADMIN)
    const watched = { ...guardedRouter(), isServer: true }
    signedOut()
    await recheckRefusedSession({
      error: new Error(ERROR_CODES.UNAUTHORIZED.code),
      queryClient: context.context.queryClient,
      router: watched,
    })

    expect(sessionRequest).toHaveBeenCalledOnce()
    expect(watched.invalidate).not.toHaveBeenCalled()
  })
})

describe("admin page permissions", () => {
  it("lets an editor into a page that needs only the console, and sends them back to the dashboard from the users, their sessions, the settings and the audit log", async () => {
    const context = protectedPageContext()
    session(AUTH.ROLE.EDITOR)
    await requireAdmin(context)

    expect(() => {
      requirePermission({ admin: ["access"] })(context)
    }).not.toThrow()

    const refused = [
      { auditLog: ["read"] },
      { session: ["list"] },
      { settings: ["manage"] },
      { user: ["list"] },
      { user: ["get"] },
    ] as const
    const answers = await Promise.allSettled(refused.map((permission) => Promise.try(requirePermission(permission), context)))

    expect(answers).toMatchObject(refused.map(() => ({ reason: { options: { to: ROUTES.ADMIN.INDEX } }, status: "rejected" })))
  })

  it("refuses every admin page to a customer and to a caller without a session", async () => {
    const context = protectedPageContext()
    session(AUTH.ROLE.CUSTOMER)

    await expect(requireAdmin(context)).rejects.toHaveProperty("options.to", ROUTES.APP.INDEX)
    await expect(Promise.try(requirePermission({ admin: ["access"] }), context)).rejects.toHaveProperty("options.to", ROUTES.ADMIN.INDEX)
    await expect(Promise.try(requirePermission({ auditLog: ["read"] }), routeContext())).rejects.toHaveProperty(
      "options.to",
      ROUTES.ADMIN.INDEX,
    )
  })
})

describe("the staff two-factor step", () => {
  it.each([AUTH.ROLE.ADMIN, AUTH.ROLE.EDITOR])("opens the two-factor step for a %s without two-factor authentication", async (role) => {
    sessionRequest.mockResolvedValue(createAuthSessionFixture({ role, twoFactorEnabled: false }))

    await expect(
      requireStaffTwoFactorSetup({ ...protectedPageContext({ publicHref: ROUTES.AUTH.TWO_FACTOR_SETUP }), search: {} }),
    ).resolves.toHaveProperty("session.user.role", role)
  })

  it("sends staff who already have two-factor authentication from the two-factor step to the console or the page they opened", async () => {
    session(AUTH.ROLE.EDITOR)

    await expect(
      requireStaffTwoFactorSetup({ ...protectedPageContext({ publicHref: ROUTES.AUTH.TWO_FACTOR_SETUP }), search: {} }),
    ).rejects.toHaveProperty("options.to", ROUTES.ADMIN.INDEX)
    await expect(
      requireStaffTwoFactorSetup({
        ...protectedPageContext({ publicHref: ROUTES.AUTH.TWO_FACTOR_SETUP }),
        search: { redirect: ROUTES.ADMIN.USERS.ALL },
      }),
    ).rejects.toHaveProperty("options.href", ROUTES.ADMIN.USERS.ALL)
  })

  it("sends a customer from the two-factor step to their workspace and a signed-out visitor to sign in", async () => {
    session(AUTH.ROLE.CUSTOMER)

    await expect(
      requireStaffTwoFactorSetup({ ...protectedPageContext({ publicHref: ROUTES.AUTH.TWO_FACTOR_SETUP }), search: {} }),
    ).rejects.toHaveProperty("options.to", ROUTES.APP.INDEX)

    signedOut()

    await expect(
      requireStaffTwoFactorSetup({ ...protectedPageContext({ publicHref: ROUTES.AUTH.TWO_FACTOR_SETUP }), search: {} }),
    ).rejects.toHaveProperty("options.to", ROUTES.AUTH.SIGN_IN)
  })
})
