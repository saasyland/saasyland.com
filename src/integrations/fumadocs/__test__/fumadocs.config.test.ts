import { readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import config from "~/src/integrations/fumadocs/fumadocs.config"
import { BLOG_DIRECTORY, DOCS_DIRECTORY } from "~/src/integrations/fumadocs/fumadocs.indexes"
import { blogSchema } from "~/src/integrations/fumadocs/fumadocs.schema"

import { BLOG_AUTHOR } from "~/src/data/blog"

const COLLECTIONS = readFileSync("src/integrations/fumadocs/fumadocs.collections.ts", "utf8")

describe("content schema", () => {
  it("compiles the documentation and blog from the directories the content indexes read", () => {
    expect(COLLECTIONS).toContain(`base: "../../../${DOCS_DIRECTORY}"`)
    expect(COLLECTIONS).toContain(`base: "../../../${BLOG_DIRECTORY}"`)
  })

  it("accepts dates, defaults published posts and rejects incomplete FAQs", () => {
    expect(blogSchema.parse({ author: BLOG_AUTHOR.PIOTR_BOROWIECKI, date: new Date("2026-09-01"), title: "Release" })).toMatchObject({
      published: true,
    })
    expect(
      blogSchema.safeParse({ author: BLOG_AUTHOR.PIOTR_BOROWIECKI, date: "2026-09-01", faq: [{ question: "Why?" }], title: "Release" })
        .success,
    ).toBe(false)
  })
})

describe("MDX options", () => {
  it("highlights code with the GitHub themes and adds no rehype plugin", () => {
    expect(config.mdxOptions).toStrictEqual({
      rehypeCodeOptions: {
        colorReplacements: { "github-dark": { "#6a737d": "#78828c" }, "github-light": { "#e36209": "#c55300" } },
        themes: { dark: "github-dark", light: "github-light" },
      },
    })
  })
})
