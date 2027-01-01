import type { JSX } from "react"
import { renderToString } from "react-dom/server"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createFollowedSession } from "~/src/integrations/better-auth/__test__/fixtures/auth.followed-session.fixture"
import {
  createAuthSessionFixture,
  createMissingAuthSessionResult,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { SESSION } from "~/src/modules/session/session.constants"
import { currentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { useVisitorWorkspace } from "~/src/hooks/site/use-visitor-workspace"

import { ROUTES } from "~/src/routes"

const SIGNED_OUT = "Sign in"

const Workspace = (): JSX.Element => <p>{useVisitorWorkspace() ?? SIGNED_OUT}</p>

const withQueries = (queryClient: QueryClient): JSX.Element => (
  <QueryClientProvider client={queryClient}>
    <Workspace />
  </QueryClientProvider>
)

const isMarked = (): boolean => document.documentElement.hasAttribute(SESSION.ATTRIBUTE)

beforeEach(() => {
  document.documentElement.removeAttribute(SESSION.ATTRIBUTE)
  vi.spyOn(currentSessionQuery, "queryFn")
})

describe(useVisitorWorkspace, () => {
  it("hydrates the signed-out text a prerendered page holds, even when the browser already has the session, and shows the workspace after", async () => {
    const container = document.createElement("div")
    document.body.replaceChildren(container)
    container.innerHTML = renderToString(withQueries(new QueryClient()))
    document.documentElement.setAttribute(SESSION.ATTRIBUTE, "")
    const { queryClient: cached } = createFollowedSession(new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } }))
    cached.setQueryData(currentSessionQuery.queryKey, createAuthSessionFixture({ role: AUTH.ROLE.ADMIN }))
    const onRecoverableError = vi.fn<() => void>()

    render(withQueries(cached), { container, hydrate: true, onRecoverableError })

    await expect(screen.findByText(ROUTES.ADMIN.INDEX)).resolves.toBeVisible()
    expect(onRecoverableError).not.toHaveBeenCalled()
    expect(isMarked()).toBe(true)
  })

  it("asks a page the Worker marked as signed in for its session, and leads a customer to the customer workspace", async () => {
    document.documentElement.setAttribute(SESSION.ATTRIBUTE, "")
    vi.spyOn(currentSessionQuery, "queryFn").mockResolvedValue(createAuthSessionFixture({ role: AUTH.ROLE.CUSTOMER }))

    render(withQueries(createFollowedSession().queryClient))

    await expect(screen.findByText(ROUTES.APP.INDEX)).resolves.toBeVisible()
    expect(currentSessionQuery.queryFn).toHaveBeenCalledOnce()
  })

  it("asks for no session on a page the Worker left unmarked, whatever cookies the browser kept from an earlier sign-in", () => {
    vi.spyOn(currentSessionQuery, "queryFn").mockResolvedValue(createAuthSessionFixture())

    render(withQueries(createFollowedSession().queryClient))

    expect(screen.getByText(SIGNED_OUT)).toBeVisible()
    expect(currentSessionQuery.queryFn).not.toHaveBeenCalled()
    expect(isMarked()).toBe(false)
  })

  it("removes the mark when the session behind the cookie has ended, so the page shows sign-in again", async () => {
    document.documentElement.setAttribute(SESSION.ATTRIBUTE, "")
    vi.spyOn(currentSessionQuery, "queryFn").mockResolvedValue(createMissingAuthSessionResult())

    render(withQueries(createFollowedSession().queryClient))

    await waitFor(() => {
      expect(isMarked()).toBe(false)
    })

    expect(screen.getByText(SIGNED_OUT)).toBeVisible()
  })

  it("marks the page once the visitor signs in without reloading it", async () => {
    const { queryClient } = createFollowedSession()
    render(withQueries(queryClient))

    act(() => {
      queryClient.setQueryData(currentSessionQuery.queryKey, createAuthSessionFixture({ role: AUTH.ROLE.CUSTOMER }))
    })

    await expect(screen.findByText(ROUTES.APP.INDEX)).resolves.toBeVisible()
    expect(isMarked()).toBe(true)
    expect(currentSessionQuery.queryFn).not.toHaveBeenCalled()
  })
})
