import type { QueryKey } from "@tanstack/react-query"
import { createMemoryHistory } from "@tanstack/react-router"
import { expect, vi } from "vite-plus/test"

import { leafRouteMatch } from "~/src/platform/testing/lib/route-match"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { getRouter } from "~/src/router"

type AdminRouter = ReturnType<typeof getRouter>

interface PrefetchedQuery {
  readonly queryFn?: unknown
  readonly queryKey: QueryKey
}

export const EMPTY_PAGE = { rows: [], total: 0 } as const

export const loadAsAdmin = async ({
  path,
  session = createAuthSessionFixture({ role: ROLE_CODES.ADMIN }),
}: {
  readonly path: string
  readonly session?: ReturnType<typeof createAuthSessionFixture>
}): Promise<AdminRouter> => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(session)
  vi.spyOn(getCurrentSessionQuery, "queryFn")
  const router = getRouter()
  router.options.context.queryClient.setDefaultOptions({ queries: { retry: false } })
  router.update({ context: router.options.context, history: createMemoryHistory({ initialEntries: [path] }) })
  await router.load()

  return router
}

export const expectLocalizedAdminPage = (router: AdminRouter): void => {
  expect(leafRouteMatch(router)?.status).toBe("success")
  expect(getCurrentSessionQuery.queryFn).toHaveBeenCalledOnce()
  expect(leafRouteMatch(router)?.loaderData).toHaveProperty("locale", "en-US")
  expect(leafRouteMatch(router)?.loaderData).toHaveProperty("metadata.title")
}

export const expectPrefetched = ({
  data,
  query,
  router,
}: {
  readonly data: unknown
  readonly query: PrefetchedQuery
  readonly router: AdminRouter
}): void => {
  expect(query.queryFn).toHaveBeenCalledOnce()
  expect(router.options.context.queryClient.getQueryData(query.queryKey)).toStrictEqual(data)
}

export const expectPrefetchedPage = ({
  data,
  queryKey,
  router,
}: {
  readonly data: unknown
  readonly queryKey: QueryKey
  readonly router: AdminRouter
}): void => {
  const state = router.options.context.queryClient.getQueryState(queryKey)

  expect(state?.dataUpdateCount).toBe(1)
  expect(state?.data).toStrictEqual(data)
}
