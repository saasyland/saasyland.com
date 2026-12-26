import { describe, expect, it } from "vite-plus/test"

import { isRenderable } from "~/src/lib/react/renderable-node"

describe("isRenderable", () => {
  it.each([undefined, null, true, false, "", [], [null, ""]])("leaves out %j, which React draws nothing for", (node) => {
    expect(isRenderable(node)).toBe(false)
  })

  it.each(["Saved", 0, <p key="note">Saved</p>, [null, "Saved"]])("keeps %j, which React draws", (node) => {
    expect(isRenderable(node)).toBe(true)
  })
})
