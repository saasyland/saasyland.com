import type { ReactNode } from "react"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook } from "@testing-library/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { type EmailConfirmedOptions, useEmailConfirmed } from "~/src/hooks/use-email-confirmed"

const confirmedSession = createAuthSessionFixture()
const unconfirmedSession = { ...confirmedSession, user: { ...confirmedSession.user, emailVerified: false } }

type Session = typeof confirmedSession | typeof unconfirmedSession | null

interface RenderConfirmedOptions extends Omit<EmailConfirmedOptions, "onConfirmed"> {
  readonly session?: Session
}

const renderConfirmed = ({ session, ...options }: RenderConfirmedOptions) => {
  const queryClient = new QueryClient()
  queryClient.setQueryData(getCurrentSessionQuery.queryKey, session)
  const onConfirmed = vi.fn<() => void>()

  const wrapper = ({ children }: { readonly children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  const hook = renderHook(
    ({ handler }) => {
      useEmailConfirmed({ ...options, onConfirmed: handler })
    },
    {
      initialProps: { handler: onConfirmed },
      wrapper,
    },
  )

  const setSession = (next: Session): void => {
    act(() => {
      queryClient.setQueryData(getCurrentSessionQuery.queryKey, next)
    })
  }

  return { ...hook, onConfirmed, setSession }
}

describe("useEmailConfirmed", () => {
  it("calls back once when the session it waits on turns confirmed", () => {
    const { onConfirmed, setSession } = renderConfirmed({ session: unconfirmedSession })

    setSession(unconfirmedSession)

    expect(onConfirmed).not.toHaveBeenCalled()

    setSession(confirmedSession)
    setSession(confirmedSession)

    expect(onConfirmed).toHaveBeenCalledOnce()
  })

  it("stays quiet for a session that was confirmed all along", () => {
    const { onConfirmed, setSession } = renderConfirmed({ session: confirmedSession })

    setSession(confirmedSession)

    expect(onConfirmed).not.toHaveBeenCalled()
  })

  it("counts a confirmed sign-in only when it waits for one", () => {
    const signedIn = renderConfirmed({ session: null })
    signedIn.setSession(confirmedSession)

    expect(signedIn.onConfirmed).not.toHaveBeenCalled()

    const awaitingSignIn = renderConfirmed({ awaitsSignIn: true, session: null })
    awaitingSignIn.setSession(confirmedSession)

    expect(awaitingSignIn.onConfirmed).toHaveBeenCalledOnce()
  })

  it("follows a session that loads after it mounts", () => {
    const { onConfirmed, setSession } = renderConfirmed({ awaitsSignIn: true, session: null })

    setSession(unconfirmedSession)
    setSession(confirmedSession)

    expect(onConfirmed).toHaveBeenCalledOnce()
  })

  it("calls back once for a page the server locked when the first session it reads is already confirmed", () => {
    const { onConfirmed, setSession } = renderConfirmed({ isUnconfirmed: true })

    expect(onConfirmed).not.toHaveBeenCalled()

    setSession(confirmedSession)
    setSession(confirmedSession)

    expect(onConfirmed).toHaveBeenCalledOnce()
  })

  it("calls back once for a page the server locked when another part of the page has read the confirmed session before", () => {
    const { onConfirmed, setSession } = renderConfirmed({ isUnconfirmed: true, session: confirmedSession })

    expect(onConfirmed).toHaveBeenCalledOnce()

    setSession(confirmedSession)

    expect(onConfirmed).toHaveBeenCalledOnce()
  })

  it("calls the latest callback, and none once unmounted", () => {
    const { onConfirmed, rerender, setSession, unmount } = renderConfirmed({ session: unconfirmedSession })
    const latest = vi.fn<() => void>()

    rerender({ handler: latest })
    setSession(confirmedSession)

    expect(onConfirmed).not.toHaveBeenCalled()
    expect(latest).toHaveBeenCalledOnce()

    setSession(unconfirmedSession)
    unmount()
    setSession(confirmedSession)

    expect(latest).toHaveBeenCalledOnce()
  })
})
