import type { ReactNode } from "react"

import { QueryClient } from "@tanstack/react-query"
import { getRequest } from "@tanstack/react-start/server"
import { act, renderHook } from "@testing-library/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { messagesQuery } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { SESSION } from "~/src/modules/session/session.constants"

import { useFinishSignIn } from "~/src/hooks/auth/use-finish-sign-in"

import { createTestRouter } from "~/src/lib/testing/render/render"
import { TestProviders } from "~/src/lib/testing/render/test-providers"

import { ROUTES } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

describe(useFinishSignIn, () => {
  it("removes the previous account's data, keeps public data, and continues to the guarded callback with the redirect", async () => {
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
    const clearCache = vi.spyOn(router, "clearCache")
    const translations = messagesQuery({ locale: I18N.DEFAULT_LOCALE, namespace: NAMESPACES.COMMON })
    queryClient.setQueryData(SESSION.QUERY_KEYS.ACTIVE, { key: "previous-sessions" })
    const { messages } = await queryClient.query(translations)

    await act(() => result.current())

    expect(queryClient.getQueryData(SESSION.QUERY_KEYS.ACTIVE)).toBeUndefined()
    expect(queryClient.getQueryData(translations.queryKey)).toBe(messages)
    expect(clearCache).toHaveBeenCalledOnce()
    expect(navigate).toHaveBeenCalledExactlyOnceWith({ replace: true, to: ROUTES.AUTH.CALLBACK })
    expect(router.buildLocation({ to: ROUTES.AUTH.CALLBACK }).publicHref).toBe(`${ROUTES.AUTH.CALLBACK}?redirect=%2Fapp%2Fsettings`)
  })
})
