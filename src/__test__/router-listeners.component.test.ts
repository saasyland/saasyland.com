import { expect, it, vi } from "vite-plus/test"

import {
  createAuthSessionFixture,
  createMissingAuthSessionResult,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"

import { SESSION_ATTRIBUTE } from "~/src/modules/session/session.constants"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { moveFocusAfterNavigation } from "~/src/lib/navigation/navigation-focus"

import { getRouter } from "~/src/router"

vi.mock(import("~/src/lib/navigation/navigation-focus"), { spy: true })

it("moves the focus once after each navigation, also when a hot reload creates the router again", () => {
  const routers = [getRouter(), getRouter()]

  expect(vi.mocked(moveFocusAfterNavigation).mock.calls).toStrictEqual(routers.map((router) => [router]))
})

it("keeps the page's session mark in step with the session in the query cache", () => {
  const { queryClient } = getRouter().options.context
  queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture())

  expect(document.documentElement).toHaveAttribute(SESSION_ATTRIBUTE)

  queryClient.setQueryData(getCurrentSessionQuery.queryKey, createMissingAuthSessionResult())

  expect(document.documentElement).not.toHaveAttribute(SESSION_ATTRIBUTE)
})
