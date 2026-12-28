import { globSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import {
  changelogFilePath,
  formatPost,
  joinPost,
  mergeEditedBody,
  postFilePath,
  splitPost,
  writeFrontmatter,
} from "~/src/lib/blog/post-mdx"
import { codeUnitOrder } from "~/src/lib/collections/sort-order"

const POSTS = globSync("content/blog/*.mdx").toSorted(codeUnitOrder)

const FRONTMATTER = 'title: "Shipping notes"\ndate: 2026-12-01\ntags:\n  - release\n'

const ORIGINAL = "Intro with an autolink hello@example.com.\n\n<Callout>\n- a list inside\n</Callout>\n\nClosing paragraph.\n"

const NORMALIZED =
  "Intro with an autolink [hello@example.com](mailto:hello@example.com).\n\n<Callout>\n  * a list inside\n</Callout>\n\nClosing paragraph.\n"

describe("post paths", () => {
  it("names the files of a post and a changelog entry", () => {
    expect(postFilePath({ locale: I18N.SUPPORTED_LOCALE.PL_PL, slug: "notes" })).toBe("content/blog/notes.pl-PL.mdx")
    expect(changelogFilePath({ locale: I18N.SUPPORTED_LOCALE.EN_US, number: 42 })).toBe("content/changelog/42.en-US.mdx")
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

describe(writeFrontmatter, () => {
  it("changes values in place, keeps their quoting, quotes new text fields and removes emptied ones", () => {
    const written = writeFrontmatter({
      fields: { date: "2026-12-05", description: "New description", excerpt: "", tags: ["release", "testing"], title: "Renamed" },
      frontmatter: `${FRONTMATTER}excerpt: "Old excerpt"\n`,
      quoted: ["title", "description", "excerpt"],
    })

    expect(written).toBe('title: "Renamed"\ndate: 2026-12-05\ntags:\n  - release\n  - testing\ndescription: "New description"\n')
  })

  it("writes the frontmatter of a new file", () => {
    expect(writeFrontmatter({ fields: { author: "piotr-borowiecki", title: "New" }, frontmatter: "", quoted: ["title"] })).toBe(
      'author: piotr-borowiecki\ntitle: "New"\n',
    )
  })
})

describe(mergeEditedBody, () => {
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

describe("the format of a saved post", () => {
  it.each(POSTS)("formats %s exactly as the repository's formatter does", async (file) => {
    const source = readFileSync(file, "utf8")

    await expect(formatPost(source)).resolves.toBe(source)
  })
})
