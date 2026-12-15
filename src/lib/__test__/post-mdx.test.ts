import { globSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import {
  changelogFilePath,
  formatPost,
  isoDate,
  joinPost,
  mergeEditedBody,
  postFilePath,
  postMdxProblems,
  postUrl,
  splitPost,
  writeFrontmatter,
} from "~/src/lib/post-mdx"
import { codeUnitOrder } from "~/src/lib/sort-order"

const POSTS = globSync("content/blog/*.mdx").toSorted(codeUnitOrder)

const FRONTMATTER = 'title: "Shipping notes"\ndate: 2026-12-01\ntags:\n  - release\n'

const ORIGINAL = "Intro with an autolink hello@example.com.\n\n<Callout>\n- a list inside\n</Callout>\n\nClosing paragraph.\n"

const NORMALIZED =
  "Intro with an autolink [hello@example.com](mailto:hello@example.com).\n\n<Callout>\n  * a list inside\n</Callout>\n\nClosing paragraph.\n"

describe("post paths", () => {
  it("names the files and the public address of a post and a changelog entry", () => {
    expect(postFilePath({ locale: "pl-PL", slug: "notes" })).toBe("content/blog/notes.pl-PL.mdx")
    expect(changelogFilePath({ locale: "en-US", number: 42 })).toBe("content/changelog/42.en-US.mdx")
    expect(postUrl("notes")).toBe("/blog/notes")
    expect(isoDate(new Date("2026-12-05T23:30:00.000Z"))).toBe("2026-12-05")
  })
})

describe("splitPost and joinPost", () => {
  it("separates the frontmatter from the body and joins them back", () => {
    const source = `---\n${FRONTMATTER}---\n\nBody text.\n`

    expect(splitPost(source)).toStrictEqual({ body: "Body text.\n", frontmatter: FRONTMATTER })
    expect(joinPost(splitPost(source))).toBe(source)
    expect(splitPost("Only a body.\n")).toStrictEqual({ body: "Only a body.\n", frontmatter: "" })
  })
})

describe("writeFrontmatter", () => {
  it("changes values in place, keeps their quoting, quotes new text fields and removes emptied ones", () => {
    const written = writeFrontmatter(`${FRONTMATTER}excerpt: "Old excerpt"\n`, {
      fields: { date: "2026-12-05", description: "New description", excerpt: "", tags: ["release", "testing"], title: "Renamed" },
      quoted: ["title", "description", "excerpt"],
    })

    expect(written).toBe('title: "Renamed"\ndate: 2026-12-05\ntags:\n  - release\n  - testing\ndescription: "New description"\n')
  })

  it("writes the frontmatter of a new file", () => {
    expect(writeFrontmatter("", { fields: { author: "piotr-borowiecki", title: "New" }, quoted: ["title"] })).toBe(
      'author: piotr-borowiecki\ntitle: "New"\n',
    )
  })
})

describe("mergeEditedBody", () => {
  it("keeps every block the admin did not touch exactly as it was written", () => {
    expect(mergeEditedBody({ edited: NORMALIZED, normalized: NORMALIZED, original: ORIGINAL })).toBe(ORIGINAL)
  })

  it("takes the editor's text only for the blocks the admin changed, added or removed", () => {
    const edited = NORMALIZED.replace("Closing paragraph.", "A new closing paragraph.\n\nAnd one more.")

    expect(mergeEditedBody({ edited, normalized: NORMALIZED, original: ORIGINAL })).toBe(
      "Intro with an autolink hello@example.com.\n\n<Callout>\n- a list inside\n</Callout>\n\nA new closing paragraph.\n\nAnd one more.\n",
    )
    expect(mergeEditedBody({ edited: "Closing paragraph.\n", normalized: NORMALIZED, original: ORIGINAL })).toBe("Closing paragraph.\n")
  })

  it("uses the editor's text as it is when a version does not parse or the blocks do not line up", () => {
    expect(mergeEditedBody({ edited: "<Broken>\n", normalized: NORMALIZED, original: ORIGINAL })).toBe("<Broken>\n")
    expect(mergeEditedBody({ edited: "One.\n", normalized: "One.\n\nTwo.\n", original: ORIGINAL })).toBe("One.\n")
  })
})

describe("postMdxProblems", () => {
  it.each(POSTS)("accepts %s", (file) => {
    const { body } = splitPost(readFileSync(file, "utf8"))

    expect(postMdxProblems(body)).toStrictEqual([])
  })

  it("accepts the post components with text, literal and frontmatter attributes", () => {
    expect(
      postMdxProblems(
        '<Callout title={"Plain"} type="warn">\nText with <RepositoryFact name="languages" /> facts.\n</Callout>\n\n<PostFaq entries={frontmatter.faq} />\n\n<Card href="/docs" external />\n',
      ),
    ).toStrictEqual([])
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

describe("formatPost", () => {
  it.each(POSTS)("formats %s exactly as the repository's formatter does", async (file) => {
    const source = readFileSync(file, "utf8")

    await expect(formatPost(source)).resolves.toBe(source)
  })
})
