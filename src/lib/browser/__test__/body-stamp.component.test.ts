import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { readBodyStamp, subscribeToBodyStamp } from "~/src/lib/browser/body-stamp"

const ATTRIBUTE = "data-test-stamp"
const STAMP = "4242"
const OTHER_ATTRIBUTE = "data-test-other"

describe("readBodyStamp", () => {
  afterEach(() => {
    document.body.removeAttribute(ATTRIBUTE)
    document.body.removeAttribute(OTHER_ATTRIBUTE)
  })

  it("reads the value the Worker stamped on the body, and an empty string when there is none", () => {
    expect(readBodyStamp(ATTRIBUTE)).toBe("")

    document.body.setAttribute(ATTRIBUTE, STAMP)

    expect(readBodyStamp(ATTRIBUTE)).toBe(STAMP)
  })

  it("tells a subscriber when its stamp changes, and nothing about other attributes, until it unsubscribes", async () => {
    const onChange = vi.fn<() => void>()
    const unsubscribe = subscribeToBodyStamp({ attribute: ATTRIBUTE, onChange })

    document.body.setAttribute(OTHER_ATTRIBUTE, STAMP)
    await Promise.resolve()

    expect(onChange).not.toHaveBeenCalled()

    document.body.setAttribute(ATTRIBUTE, STAMP)

    await vi.waitFor(() => {
      expect(onChange).toHaveBeenCalledOnce()
    })

    unsubscribe()
    document.body.removeAttribute(ATTRIBUTE)
    await Promise.resolve()

    expect(onChange).toHaveBeenCalledOnce()
  })
})
