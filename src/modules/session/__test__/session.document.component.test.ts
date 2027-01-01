import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { SESSION } from "~/src/modules/session/session.constants"
import { isMarkedSignedIn, subscribeToSessionMark } from "~/src/modules/session/session.document"

const OTHER_ATTRIBUTE = "data-test-other"

describe("the session mark on the document", () => {
  afterEach(() => {
    document.documentElement.removeAttribute(SESSION.ATTRIBUTE)
    document.documentElement.removeAttribute(OTHER_ATTRIBUTE)
  })

  it("reads the mark the Worker put on a page whose request carried the session cookie", () => {
    expect(isMarkedSignedIn()).toBe(false)

    document.documentElement.setAttribute(SESSION.ATTRIBUTE, "")

    expect(isMarkedSignedIn()).toBe(true)
  })

  it("tells a subscriber when the mark comes or goes, and nothing about other attributes, until it unsubscribes", async () => {
    const onChange = vi.fn<() => void>()
    const unsubscribe = subscribeToSessionMark(onChange)

    document.documentElement.setAttribute(OTHER_ATTRIBUTE, "")
    await Promise.resolve()

    expect(onChange).not.toHaveBeenCalled()

    document.documentElement.setAttribute(SESSION.ATTRIBUTE, "")

    await vi.waitFor(() => {
      expect(onChange).toHaveBeenCalledOnce()
    })

    unsubscribe()
    document.documentElement.removeAttribute(SESSION.ATTRIBUTE)
    await Promise.resolve()

    expect(onChange).toHaveBeenCalledOnce()
  })
})
