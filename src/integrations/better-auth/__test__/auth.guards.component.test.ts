import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vite-plus/test"

import { requireSignedIn } from "~/src/integrations/better-auth/auth.guards"

import { writeCookie } from "~/src/lib/browser/write-cookie"
import { sessionRequest } from "~/src/lib/testing/lib/session-request"

import { APP_SLUG } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const SESSION_COOKIE = `${APP_SLUG}.session_token`

vi.mock(import("~/src/modules/session/use-cases/get-current-session"), { spy: true })
vi.mock(import("@tanstack/react-start"), async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    createIsomorphicFn: () => Object.assign(actual.createIsomorphicFn(), { server: () => actual.createIsomorphicFn() }),
  }
})

describe("the session cookie in the browser", () => {
  it("says nothing about an ended session, because the real one is hidden from scripts", async () => {
    sessionRequest.mockResolvedValue(null)
    writeCookie({ name: SESSION_COOKIE, value: "readable" })

    await expect(
      requireSignedIn({
        cause: "enter",
        context: { queryClient: new QueryClient() },
        location: { publicHref: ROUTES.APP.INDEX },
      }),
    ).rejects.toHaveProperty("options", expect.objectContaining({ search: { redirect: ROUTES.APP.INDEX }, to: ROUTES.AUTH.SIGN_IN }))
  })
})
