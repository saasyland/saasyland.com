import { frontmatter } from "fumadocs-core/content/md/frontmatter"
import { globSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { postMdxProblems } from "~/src/integrations/fumadocs/fumadocs.blog-mdx"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

const POSTS = globSync("content/blog/*.mdx").toSorted(codeUnitOrder)

describe("postMdxProblems", () => {
  it.each(POSTS)("accepts %s", (file) => {
    const { content } = frontmatter(readFileSync(file, "utf8"))

    expect(postMdxProblems(content)).toStrictEqual([])
  })

  it("accepts the post components with text, literal and frontmatter attributes", () => {
    expect(
      postMdxProblems(
        '<Callout title={"Plain"} type="warn">\nText with <RepositoryFact name="languages" /> facts.\n</Callout>\n\n<PostFaq entries={frontmatter.faq} />\n\n<Card href="/docs" external />\n',
      ),
    ).toStrictEqual([])
  })

  it("accepts an image from the site's own folder", () => {
    expect(postMdxProblems("![The dashboard](/images/blog/dashboard-dark.webp)\n")).toStrictEqual([])
  })

  it.each([
    ['import { readFile } from "node:fs"\n', "line 1: an import or export statement runs code"],
    ["export const leak = 1\n", "line 1: an import or export statement runs code"],
    ["Text {globalThis.location.href} here.\n", "line 1: an expression in braces runs code"],
    ['{fetch("https://example.test")}\n', "line 1: an expression in braces runs code"],
    ["<script>alert(1)</script>\n", "line 1: <script> is not one of the components a post may use"],
    ["<>fragment</>\n", "line 1: <> is not one of the components a post may use"],
    ['Inline <img src="x" /> image.\n', "line 1: <img> is not one of the components a post may use"],
    [
      '<Callout title={fetch("x")} />\n',
      "line 1: <Callout> has an attribute that is code rather than text, a literal or a frontmatter field",
    ],
    ["<Card {...props} />\n", "line 1: <Card> has an attribute that is code rather than text, a literal or a frontmatter field"],
    [
      "<PostFaq entries={frontmatter[key]} />\n",
      "line 1: <PostFaq> has an attribute that is code rather than text, a literal or a frontmatter field",
    ],
    [
      "<Cards title={frontmatter.extra} />\n",
      "line 1: <Cards> has an attribute that is code rather than text, a literal or a frontmatter field",
    ],
    ["![Manifest](../../package.json?raw)\n", "line 1: an image is not a file under /images/"],
    ["![Manifest](/images/../../package.json)\n", "line 1: an image is not a file under /images/"],
    ["![Manifest](/images/cover.webp?raw)\n", "line 1: an image is not a file under /images/"],
    ["![Remote](https://example.test/cover.webp)\n", "line 1: an image is not a file under /images/"],
    ["![Remote][cover]\n\n[cover]: https://example.test/cover.webp\n", "line 1: an image is not a file under /images/"],
    [
      "<PostFaq entries={window.faq} />\n",
      "line 1: <PostFaq> has an attribute that is code rather than text, a literal or a frontmatter field",
    ],
  ])("refuses %j", (markdown, problem) => {
    expect(postMdxProblems(markdown)).toStrictEqual([problem])
  })

  it("names the line of each problem, nested ones included, and refuses MDX that does not parse", () => {
    expect(postMdxProblems("Intro.\n\n<Steps>\n<Step>\n{1 + 1}\n</Step>\n</Steps>\n")).toStrictEqual([
      "line 5: an expression in braces runs code",
    ])
    expect(postMdxProblems("<Callout>\nnever closed\n")).toStrictEqual(["the MDX does not parse"])
  })
})
