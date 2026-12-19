import type { ReactNode } from "react"

import { QueryClient } from "@tanstack/react-query"
import { createRootRoute, createRoute } from "@tanstack/react-router"
import { renderHook } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { TestProviders, createTestRouter } from "~/src/platform/testing/lib/render"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES, type Role } from "~/src/integrations/better-auth/auth.roles"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { useCanOpen, usePermission, usePermitted } from "~/src/hooks/use-permissions"

import { ROUTES } from "~/src/routes"

const USERS = { id: "users", permission: { user: ["list"] } } as const
const CONSOLE = { id: "console", permission: { admin: ["access"] } } as const

const useCanBan = () => usePermission({ user: ["ban"] })

const usePermittedItems = () => usePermitted([USERS, CONSOLE])

const useCanOpenUsers = () => useCanOpen()(ROUTES.ADMIN.USERS.ALL)

const renderAs = <Result,>({ hook, role }: { readonly hook: () => Result; readonly role: Role }) => {
  const queryClient = new QueryClient()
  queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture({ role }))

  const root = createRootRoute()
  const router = createTestRouter({
    path: ROUTES.ADMIN.INDEX,
    routeTree: root.addChildren([
      createRoute({ getParentRoute: () => root, path: ROUTES.ADMIN.INDEX }),
      createRoute({ getParentRoute: () => root, path: ROUTES.ADMIN.USERS.ALL, staticData: { permission: USERS.permission } }),
    ]),
  })
  const wrapper = ({ children }: { readonly children: ReactNode }) => (
    <TestProviders queryClient={queryClient} router={router}>
      {children}
    </TestProviders>
  )

  return { ...renderHook(hook, { wrapper }), queryClient }
}

afterEach(() => vi.restoreAllMocks())

describe("usePermission", () => {
  it.each([
    { expected: true, role: ROLE_CODES.ADMIN },
    { expected: false, role: ROLE_CODES.EDITOR },
  ])("answers $expected to the role $role for a ban", ({ expected, role }) => {
    const { result } = renderAs({ hook: useCanBan, role })

    expect(result.current).toBe(expected)
  })
})

describe("usePermitted", () => {
  it.each([
    { expected: [USERS, CONSOLE], role: ROLE_CODES.ADMIN },
    { expected: [CONSOLE], role: ROLE_CODES.EDITOR },
    { expected: [], role: ROLE_CODES.CUSTOMER },
  ])("returns the items the role $role may see", ({ expected, role }) => {
    const { result } = renderAs({ hook: usePermittedItems, role })

    expect(result.current).toStrictEqual(expected)
  })
})

describe("useCanOpen", () => {
  it.each([
    { expected: true, role: ROLE_CODES.ADMIN },
    { expected: false, role: ROLE_CODES.EDITOR },
  ])("answers $expected for a page that needs a permission to the role $role", ({ expected, role }) => {
    const { result } = renderAs({ hook: useCanOpen, role })

    expect(result.current(ROUTES.ADMIN.USERS.ALL)).toBe(expected)
  })

  it("opens a page that needs no permission to every role", () => {
    const { result } = renderAs({ hook: useCanOpen, role: ROLE_CODES.CUSTOMER })

    expect(result.current(ROUTES.ADMIN.INDEX)).toBe(true)
  })
})

describe("the hooks after sign-out", () => {
  it.each([
    { hook: useCanBan, name: "usePermission", signedIn: true, signedOut: false },
    { hook: usePermittedItems, name: "usePermitted", signedIn: [USERS, CONSOLE], signedOut: [] },
    { hook: useCanOpenUsers, name: "useCanOpen", signedIn: true, signedOut: false },
  ])("$name denies once the session is gone from the cache and does not request it again", ({ hook, signedIn, signedOut }) => {
    const request = vi.spyOn(getCurrentSessionQuery, "queryFn")
    const { queryClient, rerender, result } = renderAs<unknown>({ hook, role: ROLE_CODES.ADMIN })
    expect(result.current).toStrictEqual(signedIn)

    queryClient.clear()
    rerender()

    expect(result.current).toStrictEqual(signedOut)
    expect(request).not.toHaveBeenCalled()
  })
})
