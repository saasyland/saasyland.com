import type { ReactNode } from "react"

import { QueryClient } from "@tanstack/react-query"
import { getRequest } from "@tanstack/react-start/server"
import { act, renderHook } from "@testing-library/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { currentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { useFinishSignIn } from "~/src/hooks/auth/use-finish-sign-in"

import { createTestRouter } from "~/src/lib/testing/render/render"
import { TestProviders } from "~/src/lib/testing/render/test-providers"

import { ROUTES } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

describe(useFinishSignIn, () => {
  it("marks the cached session as old, then continues to the guarded callback with the redirect", async () => {
    vi.mocked(getRequest).mockReturnValue(new Request(new URL(ROUTES.AUTH.SIGN_IN, "http://127.0.0.1:3000")))
    const router = createTestRouter({ path: `${ROUTES.AUTH.SIGN_IN}?redirect=%2Fapp%2Fsettings`, routeTree })
    const queryClient = new QueryClient()
    const wrapper = ({ children }: { readonly children: ReactNode }) => (
      <TestProviders queryClient={queryClient} router={router}>
        {children}
      </TestProviders>
    )
    const { result } = renderHook(() => useFinishSignIn(), { wrapper })
    const navigate = vi.spyOn(router, "navigate").mockResolvedValue()
    queryClient.setQueryData(currentSessionQuery.queryKey, null)

    await act(() => result.current())

    expect(queryClient.getQueryState(currentSessionQuery.queryKey)).toHaveProperty("isInvalidated", true)
    expect(navigate).toHaveBeenCalledExactlyOnceWith({ replace: true, to: ROUTES.AUTH.CALLBACK })
    expect(router.buildLocation({ to: ROUTES.AUTH.CALLBACK }).publicHref).toBe(`${ROUTES.AUTH.CALLBACK}?redirect=%2Fapp%2Fsettings`)
  })
})
