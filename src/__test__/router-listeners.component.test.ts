import { describe, expect, it, vi } from "vite-plus/test"

import {
  createAuthSessionFixture,
  createMissingAuthSessionResult,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"

import { SESSION } from "~/src/modules/session/session.constants"
import { currentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { moveFocusAfterNavigation } from "~/src/lib/navigation/navigation-focus"

import { getRouter } from "~/src/router"

vi.mock(import("~/src/lib/navigation/navigation-focus"), { spy: true })

describe("the listeners of the router", () => {
  it("moves the focus once after each navigation, also when a hot reload creates the router again", () => {
    const routers = [getRouter(), getRouter()]

    expect(vi.mocked(moveFocusAfterNavigation).mock.calls).toStrictEqual(routers.map((router) => [router]))
  })

  it("follows the session in the browser, so the page's mark keeps in step with it", () => {
    const { queryClient } = getRouter().options.context
    queryClient.setQueryData(currentSessionQuery.queryKey, createAuthSessionFixture())

    expect(document.documentElement).toHaveAttribute(SESSION.ATTRIBUTE)

    queryClient.setQueryData(currentSessionQuery.queryKey, createMissingAuthSessionResult())

    expect(document.documentElement).not.toHaveAttribute(SESSION.ATTRIBUTE)
  })
})
