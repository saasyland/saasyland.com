import { describe, expect, it } from "vite-plus/test"

import type { Translations } from "~/src/modules/_core/types/translations"

import { jsxTags, replaceJsxTags, textOutsideJsxTags } from "~/src/lib/translations/jsx-tags"

const COMPONENT: Translations["tagGrammar"] = { attribute: /\s+[A-Za-z-]+(?:="[^"]*")?/uy, opening: /<[A-Z][A-Za-z]*/uy }

describe(jsxTags, () => {
  it("finds each tag with its name and the attributes between the name and the end of the tag", () => {
    expect(jsxTags({ grammar: COMPONENT, text: 'a <Card title="x" wide /> b <Note>' })).toStrictEqual([
      { attributes: ' title="x" wide', end: 25, index: 2, opening: "<Card" },
      { attributes: "", end: 34, index: 28, opening: "<Note" },
    ])
  })

  it("skips a less-than sign that opens no tag and a tag that never closes", () => {
    expect(jsxTags({ grammar: COMPONENT, text: '1 < 2 <Card title="x" <b>' })).toStrictEqual([])
  })

  it("replaces each tag and keeps the text around it", () => {
    expect(replaceJsxTags({ grammar: COMPONENT, replace: (tag) => tag.length.toString(), text: 'a <Card title="x" /> b <Note>' })).toBe(
      "a 18 b 6",
    )
  })
})

describe(textOutsideJsxTags, () => {
  it("splits the text around tags whose attributes hold expressions up to two braces deep", () => {
    expect(textOutsideJsxTags("a <A b={{ c: 1 }} /> d </A> e")).toStrictEqual(["a ", " d ", " e"])
  })

  it("keeps as text a tag with a third brace level, a brace or a less-than sign outside its braces, or no end", () => {
    expect(textOutsideJsxTags("<A b={{{ c }}}>")).toStrictEqual(["<A b={{{ c }}}>"])
    expect(textOutsideJsxTags("<A b=}>")).toStrictEqual(["<A b=}>"])
    expect(textOutsideJsxTags("<A <B>")).toStrictEqual(["<A ", ""])
    expect(textOutsideJsxTags("<A b={1}")).toStrictEqual(["<A b={1}"])
    expect(textOutsideJsxTags("1 < 2")).toStrictEqual(["1 < 2"])
  })
})
