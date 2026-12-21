import type { JSX } from "react"
import { renderToString } from "react-dom/server"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, cleanup, render, screen, waitFor } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vite-plus/test"

import {
  createAuthSessionFixture,
  createMissingAuthSessionResult,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"

import { createMarkingQueryClient } from "~/src/modules/session/__test__/fixtures/marking-query-client"
import { SESSION_ATTRIBUTE } from "~/src/modules/session/session.constants"
import { type getCurrentSession, getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { useVisitorWorkspace } from "~/src/hooks/use-visitor-workspace"

import { ROUTES } from "~/src/routes"

const sessionRequest = vi.hoisted(() => vi.fn<typeof getCurrentSession>())

vi.mock(import("~/src/modules/session/use-cases/get-current-session"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, getCurrentSessionQuery: { ...actual.getCurrentSessionQuery, queryFn: sessionRequest } }
})

const SIGNED_OUT = "Sign in"

const Workspace = (): JSX.Element => <p>{useVisitorWorkspace() ?? SIGNED_OUT}</p>

const withQueries = (queryClient: QueryClient): JSX.Element => (
  <QueryClientProvider client={queryClient}>
    <Workspace />
  </QueryClientProvider>
)

const isMarked = (): boolean => document.documentElement.hasAttribute(SESSION_ATTRIBUTE)

afterEach(() => {
  cleanup()
  document.documentElement.removeAttribute(SESSION_ATTRIBUTE)
  document.body.replaceChildren()
  sessionRequest.mockReset()
})

it("hydrates the signed-out text a prerendered page holds, even when the browser already has the session, and shows the workspace after", async () => {
  const container = document.createElement("div")
  document.body.replaceChildren(container)
  container.innerHTML = renderToString(withQueries(new QueryClient()))
  document.documentElement.setAttribute(SESSION_ATTRIBUTE, "")
  const cached = createMarkingQueryClient(new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } }))
  cached.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture({ role: ROLE_CODES.ADMIN }))
  const onRecoverableError = vi.fn<() => void>()

  render(withQueries(cached), { container, hydrate: true, onRecoverableError })

  await expect(screen.findByText(ROUTES.ADMIN.INDEX)).resolves.toBeVisible()
  expect(onRecoverableError).not.toHaveBeenCalled()
  expect(isMarked()).toBe(true)
})

it("asks a page the Worker marked as signed in for its session, and leads a customer to the customer workspace", async () => {
  document.documentElement.setAttribute(SESSION_ATTRIBUTE, "")
  sessionRequest.mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.CUSTOMER }))

  render(withQueries(createMarkingQueryClient()))

  await expect(screen.findByText(ROUTES.APP.INDEX)).resolves.toBeVisible()
  expect(sessionRequest).toHaveBeenCalledOnce()
})

it("asks for no session on a page the Worker left unmarked, whatever cookies the browser kept from an earlier sign-in", () => {
  sessionRequest.mockResolvedValue(createAuthSessionFixture())

  render(withQueries(createMarkingQueryClient()))

  expect(screen.getByText(SIGNED_OUT)).toBeVisible()
  expect(sessionRequest).not.toHaveBeenCalled()
  expect(isMarked()).toBe(false)
})

it("removes the mark when the session behind the cookie has ended, so the page shows sign-in again", async () => {
  document.documentElement.setAttribute(SESSION_ATTRIBUTE, "")
  sessionRequest.mockResolvedValue(createMissingAuthSessionResult())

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
    queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture({ role: ROLE_CODES.CUSTOMER }))
  })

  await expect(screen.findByText(ROUTES.APP.INDEX)).resolves.toBeVisible()
  expect(isMarked()).toBe(true)
  expect(sessionRequest).not.toHaveBeenCalled()
})
