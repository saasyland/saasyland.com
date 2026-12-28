import type { ReactNode } from "react"

import { QueryClient } from "@tanstack/react-query"
import { getRequest } from "@tanstack/react-start/server"
import { act, renderHook } from "@testing-library/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { messagesQuery } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { SESSION } from "~/src/modules/session/session.constants"

import { useAuthRedirect } from "~/src/hooks/auth/use-auth-redirect"

import { TestProviders, createTestRouter } from "~/src/lib/testing/render/render"

import { ROUTES } from "~/src/routes"

const renderAuthRedirect = ({ path, returnsToPage = false }: { readonly path: string; readonly returnsToPage?: boolean }) => {
  vi.mocked(getRequest).mockReturnValue(new Request(new URL(path, "http://127.0.0.1:3000")))
  const router = createTestRouter({ path })
  const queryClient = new QueryClient()
  const wrapper = ({ children }: { readonly children: ReactNode }) => (
    <TestProviders queryClient={queryClient} router={router}>
      {children}
    </TestProviders>
  )

  return { queryClient, result: renderHook(() => useAuthRedirect({ returnsToPage }), { wrapper }).result, router }
}

describe(useAuthRedirect, () => {
  it("reads the redirect and links to auth pages that keep it, in the visitor's locale", () => {
    const { result } = renderAuthRedirect({ path: "/pl-PL/auth/sign-in?redirect=%2Fpl-PL%2Fapp%2Fsettings" })

    expect(result.current.redirect).toBe("/pl-PL/app/settings")
    expect(result.current.hrefWithRedirect(ROUTES.AUTH.CALLBACK)).toBe("/pl-PL/auth/callback?redirect=%2Fpl-PL%2Fapp%2Fsettings")
    expect(result.current.hrefWithRedirect(ROUTES.AUTH.SIGN_IN)).toBe("/pl-PL/auth/sign-in?redirect=%2Fpl-PL%2Fapp%2Fsettings")
  })

  it("returns to the page it is on, with its own search, when asked to", () => {
    const { result } = renderAuthRedirect({
      path: "/pl-PL/auth/invite?token=invitation",
      returnsToPage: true,
    })

    expect(result.current.redirect).toBe("/auth/invite?token=invitation")
    expect(result.current.hrefWithRedirect(ROUTES.AUTH.CALLBACK)).toBe(
      "/pl-PL/auth/callback?redirect=%2Fauth%2Finvite%3Ftoken%3Dinvitation",
    )
    expect(result.current.hrefWithRedirect(ROUTES.AUTH.SIGN_IN)).toBe("/pl-PL/auth/sign-in?redirect=%2Fauth%2Finvite%3Ftoken%3Dinvitation")
  })

  it("ignores a redirect that would leave the site", () => {
    const { result } = renderAuthRedirect({ path: "/auth/sign-in?redirect=%2F%2Fevil.example" })

    expect(result.current.redirect).toBeUndefined()
    expect(result.current.hrefWithRedirect(ROUTES.AUTH.CALLBACK)).toBe("/auth/callback")
  })

  it("finishes sign-in by removing the previous account's data, keeping public data, and continuing through the guarded callback with the redirect", async () => {
    const { queryClient, result, router } = renderAuthRedirect({ path: "/auth/sign-in?redirect=%2Fapp%2Fsettings" })
    const navigate = vi.spyOn(router, "navigate").mockResolvedValue()
    const clearCache = vi.spyOn(router, "clearCache")
    const translations = messagesQuery({ locale: I18N.DEFAULT_LOCALE, namespace: NAMESPACES.COMMON })
    queryClient.setQueryData(SESSION.QUERY_KEYS.ACTIVE, { key: "previous-sessions" })
    const { messages } = await queryClient.query(translations)

    await act(() => result.current.finishSignIn())

    expect(queryClient.getQueryData(SESSION.QUERY_KEYS.ACTIVE)).toBeUndefined()
    expect(queryClient.getQueryData(translations.queryKey)).toBe(messages)
    expect(clearCache).toHaveBeenCalledOnce()
    expect(navigate).toHaveBeenCalledWith({ replace: true, search: { redirect: "/app/settings" }, to: ROUTES.AUTH.CALLBACK })
  })
})
