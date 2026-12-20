import { describe, expect, it } from "vite-plus/test"

import { compileStylesheet } from "~/src/integrations/tailwindcss/tailwindcss.compile"
import { cardStylesheet, classNamesOf } from "~/src/integrations/takumi/takumi.utils"

const UNKNOWN_TO_TAKUMI = /\b(?:animation-timeline|contain-intrinsic-size|margin-trim|quotes|scrollbar-(?:color|gutter|width))\s*:/u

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

describe("cardStylesheet", () => {
  it("keeps the theme and the rules of the card's classes, and drops every other rule with the block it leaves empty", () => {
    const theme = ":root { --ring: blue; }"
    const cardRule = String.raw`.max-w-\[2rem\] { max-width: 2rem; &:hover { color: red; } }`
    const css = [
      theme,
      "* { margin: 0; }",
      cardRule,
      ".no-scrollbar { scrollbar-width: none; }",
      "@supports (scrollbar-gutter: stable) { html { scrollbar-gutter: stable; } }",
      "@layer properties { @supports (not (margin-trim: block)) { :root { --shimmer-angle: 20deg; } } }",
    ].join("\n")

    expect(cardStylesheet({ classNames: ["max-w-[2rem]"], css })).toBe([theme, cardRule].join("\n"))
  })

  it("leaves none of the properties of the site's stylesheet that Takumi warns about", async () => {
    const classNames = ["field-grid", "bg-background"]
    const stylesheet = await compileStylesheet("src/presentation/styles/globals.css")
    const css = stylesheet.build(classNames)

    expect(css).toMatch(UNKNOWN_TO_TAKUMI)
    expect(cardStylesheet({ classNames, css })).not.toMatch(UNKNOWN_TO_TAKUMI)
  })
})
