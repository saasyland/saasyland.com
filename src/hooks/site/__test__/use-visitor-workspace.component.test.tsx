import type { JSX } from "react"
import { renderToString } from "react-dom/server"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import {
  createAuthSessionFixture,
  createMissingAuthSessionResult,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { createMarkingQueryClient } from "~/src/modules/session/__test__/fixtures/marking-query-client"
import { SESSION } from "~/src/modules/session/session.constants"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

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
  vi.spyOn(getCurrentSessionQuery, "queryFn")
})

describe(useVisitorWorkspace, () => {
  it("hydrates the signed-out text a prerendered page holds, even when the browser already has the session, and shows the workspace after", async () => {
    const container = document.createElement("div")
    document.body.replaceChildren(container)
    container.innerHTML = renderToString(withQueries(new QueryClient()))
    document.documentElement.setAttribute(SESSION.ATTRIBUTE, "")
    const cached = createMarkingQueryClient(new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } }))
    cached.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture({ role: AUTH.ROLE.ADMIN }))
    const onRecoverableError = vi.fn<() => void>()

    render(withQueries(cached), { container, hydrate: true, onRecoverableError })

    await expect(screen.findByText(ROUTES.ADMIN.INDEX)).resolves.toBeVisible()
    expect(onRecoverableError).not.toHaveBeenCalled()
    expect(isMarked()).toBe(true)
  })

  it("asks a page the Worker marked as signed in for its session, and leads a customer to the customer workspace", async () => {
    document.documentElement.setAttribute(SESSION.ATTRIBUTE, "")
    vi.spyOn(getCurrentSessionQuery, "queryFn").mockResolvedValue(createAuthSessionFixture({ role: AUTH.ROLE.CUSTOMER }))

    render(withQueries(createMarkingQueryClient()))

    await expect(screen.findByText(ROUTES.APP.INDEX)).resolves.toBeVisible()
    expect(getCurrentSessionQuery.queryFn).toHaveBeenCalledOnce()
  })

  it("asks for no session on a page the Worker left unmarked, whatever cookies the browser kept from an earlier sign-in", () => {
    vi.spyOn(getCurrentSessionQuery, "queryFn").mockResolvedValue(createAuthSessionFixture())

    render(withQueries(createMarkingQueryClient()))

    expect(screen.getByText(SIGNED_OUT)).toBeVisible()
    expect(getCurrentSessionQuery.queryFn).not.toHaveBeenCalled()
    expect(isMarked()).toBe(false)
  })

  it("removes the mark when the session behind the cookie has ended, so the page shows sign-in again", async () => {
    document.documentElement.setAttribute(SESSION.ATTRIBUTE, "")
    vi.spyOn(getCurrentSessionQuery, "queryFn").mockResolvedValue(createMissingAuthSessionResult())

    render(withQueries(createMarkingQueryClient()))

    await waitFor(() => {
      expect(isMarked()).toBe(false)
    })

    expect(screen.getByText(SIGNED_OUT)).toBeVisible()
  })

  it("marks the page once the visitor signs in without reloading it", async () => {
    const queryClient = createMarkingQueryClient()
    render(withQueries(queryClient))

    act(() => {
      queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture({ role: AUTH.ROLE.CUSTOMER }))
    })

    await expect(screen.findByText(ROUTES.APP.INDEX)).resolves.toBeVisible()
    expect(isMarked()).toBe(true)
    expect(getCurrentSessionQuery.queryFn).not.toHaveBeenCalled()
  })
})
