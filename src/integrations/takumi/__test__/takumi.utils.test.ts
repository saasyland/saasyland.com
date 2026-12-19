import { describe, expect, it } from "vite-plus/test"

import { classNamesOf } from "~/src/integrations/takumi/takumi.utils"

describe("classNamesOf", () => {
  it("lists the classes of a node and of every node inside it", () => {
    expect(
      classNamesOf({
        children: [
          { className: "size-10", src: "<svg />", type: "image" },
          { children: [{ className: "font-semibold  tracking-tight", text: "Title", type: "text" }], type: "container" },
          { type: "container" },
        ],
        className: "flex items-center",
        type: "container",
      }),
    ).toStrictEqual(["flex", "items-center", "size-10", "font-semibold", "tracking-tight"])
  })
})
