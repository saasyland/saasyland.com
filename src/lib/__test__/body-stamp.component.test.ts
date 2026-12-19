import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { readBodyStamp, subscribeToBodyStamps } from "~/src/lib/body-stamp"

const ATTRIBUTE = "data-test-stamp"
const STAMP = "4242"

describe("readBodyStamp", () => {
  afterEach(() => {
    document.body.removeAttribute(ATTRIBUTE)
  })

  it("reads the value the Worker stamped on the body, and an empty string when there is none", () => {
    expect(readBodyStamp(ATTRIBUTE)).toBe("")

    document.body.setAttribute(ATTRIBUTE, STAMP)

    expect(readBodyStamp(ATTRIBUTE)).toBe(STAMP)
  })
  it("tells a subscriber when a stamp on the body changes, until it unsubscribes", async () => {
    const onChange = vi.fn<() => void>()
    const unsubscribe = subscribeToBodyStamps(onChange)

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
