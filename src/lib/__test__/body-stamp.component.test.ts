import { afterEach, describe, expect, it } from "vite-plus/test"

import { readBodyStamp } from "~/src/lib/body-stamp"

const ATTRIBUTE = "data-test-stamp"

describe("readBodyStamp", () => {
  afterEach(() => {
    document.body.removeAttribute(ATTRIBUTE)
  })

  it("reads the value the Worker stamped on the body, and an empty string when there is none", () => {
    expect(readBodyStamp(ATTRIBUTE)).toBe("")

    document.body.setAttribute(ATTRIBUTE, "4242")

    expect(readBodyStamp(ATTRIBUTE)).toBe("4242")
  })
})
