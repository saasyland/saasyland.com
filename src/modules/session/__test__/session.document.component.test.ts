import { QueryClient, dehydrate, hydrate } from "@tanstack/react-query"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import {
  createAuthSessionFixture,
  createMissingAuthSessionResult,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"

import { createMarkingQueryClient } from "~/src/modules/session/__test__/fixtures/marking-query-client"
import { SESSION_ATTRIBUTE } from "~/src/modules/session/session.constants"
import { isMarkedSignedIn, markSessionOnDocument, subscribeToSessionMark } from "~/src/modules/session/session.document"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

const OTHER_ATTRIBUTE = "data-test-other"

const isMarked = (): boolean => document.documentElement.hasAttribute(SESSION_ATTRIBUTE)

describe("the session mark on the document", () => {
  afterEach(() => {
    document.documentElement.removeAttribute(SESSION_ATTRIBUTE)
    document.documentElement.removeAttribute(OTHER_ATTRIBUTE)
  })

  it("reads the mark the Worker put on a page whose request carried the session cookie", () => {
    expect(isMarkedSignedIn()).toBe(false)

    document.documentElement.setAttribute(SESSION_ATTRIBUTE, "")

    expect(isMarkedSignedIn()).toBe(true)
  })

  it("tells a subscriber when the mark comes or goes, and nothing about other attributes, until it unsubscribes", async () => {
    const onChange = vi.fn<() => void>()
    const unsubscribe = subscribeToSessionMark(onChange)

    document.documentElement.setAttribute(OTHER_ATTRIBUTE, "")
    await Promise.resolve()

    expect(onChange).not.toHaveBeenCalled()

    document.documentElement.setAttribute(SESSION_ATTRIBUTE, "")

    await vi.waitFor(() => {
      expect(onChange).toHaveBeenCalledOnce()
    })

    unsubscribe()
    document.documentElement.removeAttribute(SESSION_ATTRIBUTE)
    await Promise.resolve()

    expect(onChange).toHaveBeenCalledOnce()
  })

  it("follows every session the cache receives: marked while signed in, unmarked once the session has ended", () => {
    const queryClient = createMarkingQueryClient()

    queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture())

    expect(isMarked()).toBe(true)

    queryClient.setQueryData(getCurrentSessionQuery.queryKey, createMissingAuthSessionResult())

    expect(isMarked()).toBe(false)
  })

  it("takes the mark off a page whose HTML already says that the session has ended", () => {
    document.documentElement.setAttribute(SESSION_ATTRIBUTE, "")
    const serverClient = new QueryClient()
    serverClient.setQueryData(getCurrentSessionQuery.queryKey, createMissingAuthSessionResult())

    hydrate(createMarkingQueryClient(), dehydrate(serverClient))

    expect(isMarked()).toBe(false)
  })

  it("keeps the Worker's mark while no session has arrived, and leaves the document alone on the server", () => {
    document.documentElement.setAttribute(SESSION_ATTRIBUTE, "")
    const queryClient = createMarkingQueryClient()

    queryClient.setQueryData(["other"], 1)

    expect(isMarked()).toBe(true)

    const serverClient = new QueryClient()
    serverClient.setQueryData(getCurrentSessionQuery.queryKey, createMissingAuthSessionResult())
    markSessionOnDocument({ queryClient: serverClient, router: { isServer: true } })

    expect(isMarked()).toBe(true)
  })
})
