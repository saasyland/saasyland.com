import { type ReactNode } from "react"

import { QueryClient } from "@tanstack/react-query"
import { getRequest } from "@tanstack/react-start/server"
import { act, renderHook } from "@testing-library/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { TestProviders, createTestRouter } from "~/src/platform/testing/lib/render"

import { messagesQueryOptions } from "~/src/integrations/use-intl/i18n.messages"

import { SESSION_QUERY_KEYS } from "~/src/modules/session/session.constants"

import { useAuthRedirect } from "~/src/hooks/use-auth-redirect"

const renderAuthRedirect = ({ path, target }: { readonly path: string; readonly target?: string }) => {
  vi.mocked(getRequest).mockReturnValue(new Request(new URL(path, "http://127.0.0.1:3000")))
  const router = createTestRouter({ path })
  const queryClient = new QueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <TestProviders queryClient={queryClient} router={router}>
      {children}
    </TestProviders>
  )

  return { queryClient, result: renderHook(() => useAuthRedirect(target), { wrapper }).result, router }
}

describe("useAuthRedirect", () => {
  it("reads the redirect and links to auth pages that keep it, in the visitor's locale", () => {
    const { result } = renderAuthRedirect({ path: "/pl-PL/auth/sign-in?redirect=%2Fpl-PL%2Fapp%2Fsettings" })

    expect(result.current.redirect).toBe("/pl-PL/app/settings")
    expect(result.current.hrefWithRedirect("/auth/callback")).toBe("/pl-PL/auth/callback?redirect=%2Fpl-PL%2Fapp%2Fsettings")
    expect(result.current.hrefWithRedirect("/auth/sign-in")).toBe("/pl-PL/auth/sign-in?redirect=%2Fpl-PL%2Fapp%2Fsettings")
  })

  it("returns to the page it is given in place of the redirect in the address", () => {
    const { result } = renderAuthRedirect({
      path: "/pl-PL/auth/sign-in?redirect=%2Fpl-PL%2Fapp%2Fsettings",
      target: "/auth/invite?token=invitation",
    })

    expect(result.current.redirect).toBe("/auth/invite?token=invitation")
    expect(result.current.hrefWithRedirect("/auth/callback")).toBe("/pl-PL/auth/callback?redirect=%2Fauth%2Finvite%3Ftoken%3Dinvitation")
    expect(result.current.hrefWithRedirect("/auth/sign-in")).toBe("/pl-PL/auth/sign-in?redirect=%2Fauth%2Finvite%3Ftoken%3Dinvitation")
  })

  it("ignores a redirect that would leave the site", () => {
    const { result } = renderAuthRedirect({ path: "/auth/sign-in?redirect=%2F%2Fevil.example" })

    expect(result.current.redirect).toBeUndefined()
    expect(result.current.hrefWithRedirect("/auth/callback")).toBe("/auth/callback")
  })

  it("finishes sign-in by removing the previous account's data, keeping public data, and continuing through the guarded callback with the redirect", async () => {
    const { queryClient, result, router } = renderAuthRedirect({ path: "/auth/sign-in?redirect=%2Fapp%2Fsettings" })
    const navigate = vi.spyOn(router, "navigate").mockResolvedValue()
    const clearCache = vi.spyOn(router, "clearCache")
    const translations = messagesQueryOptions({ locale: "en-US", namespace: "common" })
    queryClient.setQueryData(SESSION_QUERY_KEYS.ACTIVE, { key: "previous-sessions" })
    await queryClient.query(translations)

    await act(() => result.current.finishSignIn())

    expect(queryClient.getQueryData(SESSION_QUERY_KEYS.ACTIVE)).toBeUndefined()
    expect(queryClient.getQueryData(translations.queryKey)).toBeDefined()
    expect(clearCache).toHaveBeenCalledOnce()
    expect(navigate).toHaveBeenCalledWith({ replace: true, search: { redirect: "/app/settings" }, to: "/auth/callback" })
  })
})
