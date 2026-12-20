import { afterEach, describe, expect, it } from "vite-plus/test"

import { cssLength } from "~/src/lib/css-length"

afterEach(() => {
  document.body.replaceChildren()
})

describe("cssLength", () => {
  it.each(["scrollMarginTop", "scrollPaddingTop"] as const)("reads the computed %s in pixels", (property) => {
    const element = document.createElement("section")
    element.style[property] = "72.5px"
    document.body.replaceChildren(element)

    expect(cssLength({ element, property })).toBe(72.5)
  })
})
