import { QueryClient } from "@tanstack/react-query"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { redirectIfSignedIn, requireAdmin, requireSignedIn } from "~/src/integrations/better-auth/auth.guards"
import { expireSession } from "~/src/integrations/better-auth/auth.session"
import type { Auth } from "~/src/integrations/better-auth/auth.types"
import { resolveLocale } from "~/src/integrations/use-intl/i18n.middleware"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { SESSION } from "~/src/modules/session/session.constants"
import { currentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { sessionRequest } from "~/src/lib/testing/lib/session-request"

import { ROUTES } from "~/src/routes"

vi.mock(import("~/src/modules/session/use-cases/get-current-session"), { spy: true })

const guarded = ({
  cause = "enter",
  publicHref = ROUTES.APP.INDEX,
}: {
  readonly cause?: Auth["guard"]["cause"]
  readonly publicHref?: string
} = {}): Pick<Auth["guard"], "cause" | "context" | "location"> => ({
  cause,
  context: { queryClient: new QueryClient() },
  location: { publicHref },
})

beforeEach(() => {
  sessionRequest.mockReset()
})

const outliveTheCachedSession = (): void => {
  vi.setSystemTime(Date.now() + SESSION.STALE_TIME_MS + 1)
}
const session = (role: Auth["role"]) => sessionRequest.mockResolvedValue(createAuthSessionFixture({ role }))
const signedOut = () => sessionRequest.mockResolvedValue(null)

describe("route authorization", () => {
  it("sends a signed-out visitor to sign in", async () => {
    signedOut()

    await expect(requireSignedIn(guarded())).rejects.toHaveProperty("options.to", ROUTES.AUTH.SIGN_IN)
  })

  it("allows signed-out visitors on guest routes", async () => {
    signedOut()

    await expect(redirectIfSignedIn(guarded())).resolves.toBeUndefined()
  })

  it("sends a signed-in visitor from a guest route to the callback, which knows where to go", async () => {
    session(AUTH.ROLE.CUSTOMER)

    await expect(redirectIfSignedIn(guarded())).rejects.toHaveProperty("options", {
      replace: true,
      statusCode: 307,
      to: ROUTES.AUTH.CALLBACK,
    })
  })
})

describe("route guards over the cached session", () => {
  it("admits navigations on the cached session while it is fresh, without asking the server again", async () => {
    const context = guarded()
    session(AUTH.ROLE.ADMIN)
    await requireSignedIn(context)
    await requireSignedIn(context)
    await requireSignedIn(context)

    expect(sessionRequest).toHaveBeenCalledOnce()
  })

  it.each([
    { cause: "enter", name: "a page that opens" },
    { cause: "stay", name: "a page within the workspace" },
    { cause: "preload", name: "a link under the pointer" },
  ] as const)(
    "admits $name on a stale cached session while it rechecks it, and rejects the next navigation after revocation",
    async ({ cause }) => {
      const context = guarded({ cause })
      session(AUTH.ROLE.ADMIN)
      await requireSignedIn(context)
      signedOut()
      outliveTheCachedSession()

      await expect(requireSignedIn(context)).resolves.toHaveProperty("session.user.role", AUTH.ROLE.ADMIN)

      await vi.waitFor(() => {
        expect(context.context.queryClient.getQueryData(currentSessionQuery.queryKey)).toBeNull()
      })

      await expect(requireSignedIn(context)).rejects.toHaveProperty("options.to", ROUTES.AUTH.SIGN_IN)
      expect(sessionRequest).toHaveBeenCalledTimes(2)
    },
  )

  it("tells a visitor moving within the workspace that the session ended after another check already emptied the cached session", async () => {
    const context = guarded({ cause: "stay", publicHref: ROUTES.APP.SETTINGS.INDEX })
    context.context.queryClient.setQueryData(currentSessionQuery.queryKey, null)

    await expect(requireSignedIn(context)).rejects.toHaveProperty(
      "options",
      expect.objectContaining({
        search: { error: ERROR_CODES.SESSION_EXPIRED.code, redirect: ROUTES.APP.SETTINGS.INDEX },
        to: ROUTES.AUTH.SIGN_IN,
      }),
    )
    expect(sessionRequest).not.toHaveBeenCalled()
  })

  it("rechecks a stale role in the background and judges the next navigation by the new one", async () => {
    const context = guarded()
    session(AUTH.ROLE.ADMIN)
    await requireSignedIn(context)
    session(AUTH.ROLE.CUSTOMER)
    outliveTheCachedSession()
    await requireSignedIn(context)
    await vi.waitFor(() => {
      expect(context.context.queryClient.getQueryData(currentSessionQuery.queryKey)).toHaveProperty("user.role", AUTH.ROLE.CUSTOMER)
    })

    await expect(requireSignedIn(context)).resolves.toHaveProperty("session.user.role", AUTH.ROLE.CUSTOMER)
  })

  it("shares an in-flight session check and caches it for page consumers", async () => {
    const context = guarded()
    const currentSession = createAuthSessionFixture()
    const admitted = { session: currentSession, timeZone: currentSession.user.timezone }
    const pending = Promise.withResolvers<typeof currentSession>()
    sessionRequest.mockReturnValue(pending.promise)
    const checks = Promise.all([requireSignedIn(context), requireSignedIn(context)])
    pending.resolve(currentSession)

    await expect(checks).resolves.toStrictEqual([admitted, admitted])
    expect(sessionRequest).toHaveBeenCalledOnce()
    expect(context.context.queryClient.getQueryData(currentSessionQuery.queryKey)).toStrictEqual(currentSession)
  })

  it("rechecks the session after a sign-in even while the cached one is fresh", async () => {
    const context = guarded()
    signedOut()
    await redirectIfSignedIn(context)
    session(AUTH.ROLE.CUSTOMER)
    await expireSession(context.context.queryClient)

    await expect(requireSignedIn(context)).resolves.toHaveProperty("session.user.role", AUTH.ROLE.CUSTOMER)
    expect(sessionRequest).toHaveBeenCalledTimes(2)
  })

  it("keeps server failures as errors instead of granting access or looping through sign-in", async () => {
    const error = new Error("Session service unavailable")
    sessionRequest.mockRejectedValue(error)

    await expect(requireSignedIn(guarded())).rejects.toBe(error)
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

describe("return path through authentication", () => {
  it("sends a signed-out visitor to sign-in with the page they asked for as the return path", async () => {
    signedOut()

    await expect(requireSignedIn(guarded({ publicHref: "/pl-PL/app/settings" }))).rejects.toHaveProperty(
      "options",
      expect.objectContaining({ search: { redirect: "/pl-PL/app/settings" }, to: ROUTES.AUTH.SIGN_IN }),
    )
  })
})

const PAGE_PERMISSIONS = {
  AUDIT_LOG: { auditLog: ["read"] },
  CONSOLE: { admin: ["access"] },
  SETTINGS: { settings: ["manage"] },
  USER: { session: ["list"], user: ["get"] },
  USERS: { user: ["list"] },
} as const

const openConsole = async ({
  permission,
  role,
  twoFactorEnabled = true,
}: Auth["guard"]["user"] & { readonly permission?: Auth["permission"] }) =>
  Promise.try(requireAdmin, {
    location: { publicHref: ROUTES.ADMIN.USERS.ALL },
    matches: [{}, { staticData: {} }, { staticData: { ...(permission && { permission }) } }],
    user: { role, twoFactorEnabled },
  })

describe("the admin console", () => {
  it.each(Object.values(PAGE_PERMISSIONS))("opens the page that asks for %j to an administrator", async (permission) => {
    await expect(openConsole({ permission, role: AUTH.ROLE.ADMIN })).resolves.toBeUndefined()
  })

  it("opens to an editor a page that asks for no more than the console, or for nothing of its own", async () => {
    await expect(openConsole({ permission: PAGE_PERMISSIONS.CONSOLE, role: AUTH.ROLE.EDITOR })).resolves.toBeUndefined()
    await expect(openConsole({ role: AUTH.ROLE.EDITOR })).resolves.toBeUndefined()
  })

  it.each([PAGE_PERMISSIONS.AUDIT_LOG, PAGE_PERMISSIONS.SETTINGS, PAGE_PERMISSIONS.USER, PAGE_PERMISSIONS.USERS])(
    "sends an editor back to the dashboard from the page that asks for %j",
    async (permission) => {
      await expect(openConsole({ permission, role: AUTH.ROLE.EDITOR })).rejects.toHaveProperty("options.to", ROUTES.ADMIN.INDEX)
    },
  )

  it("sends a customer to their workspace, whatever the page asks for", async () => {
    await expect(openConsole({ role: AUTH.ROLE.CUSTOMER })).rejects.toHaveProperty("options.to", ROUTES.APP.INDEX)
    await expect(openConsole({ permission: PAGE_PERMISSIONS.CONSOLE, role: AUTH.ROLE.CUSTOMER })).rejects.toHaveProperty(
      "options.to",
      ROUTES.APP.INDEX,
    )
  })

  it.each([AUTH.ROLE.ADMIN, AUTH.ROLE.EDITOR])(
    "sends the role %s without two-factor authentication to the two-factor step, keeping the page they opened",
    async (role) => {
      await expect(openConsole({ role, twoFactorEnabled: false })).rejects.toHaveProperty(
        "options",
        expect.objectContaining({ replace: true, search: { redirect: ROUTES.ADMIN.USERS.ALL }, to: ROUTES.AUTH.TWO_FACTOR_SETUP }),
      )
    },
  )
})
