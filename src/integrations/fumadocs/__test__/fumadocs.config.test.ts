import { rehypeCode } from "fumadocs-core/mdx-plugins/rehype-code"
import { remarkHeading } from "fumadocs-core/mdx-plugins/remark-heading"
import { remarkSteps } from "fumadocs-core/mdx-plugins/remark-steps"
import { describe, expect, it } from "vite-plus/test"

import { changelogEntries } from "~/src/integrations/fumadocs/fumadocs.changelog"
import config, { blog, docs } from "~/src/integrations/fumadocs/fumadocs.config"

import { BLOG_AUTHOR } from "~/src/data/blog"

describe("content schema", () => {
  it("loads the documentation and blog from their content directories", () => {
    expect(docs.docs.dir).toBe("./content/docs")
    expect(blog.dir).toBe("./content/blog")
  })

  it("accepts dates, defaults published posts and rejects incomplete FAQs", () => {
    const { schema } = blog
    if (!schema || typeof schema === "function" || !("safeParse" in schema)) {
      throw new Error("Missing blog schema")
    }
    expect(schema.parse({ author: BLOG_AUTHOR.PIOTR_BOROWIECKI, date: new Date("2026-09-01"), title: "Release" })).toMatchObject({
      published: true,
    })
    expect(
      schema.safeParse({ author: BLOG_AUTHOR.PIOTR_BOROWIECKI, date: "2026-09-01", faq: [{ question: "Why?" }], title: "Release" }).success,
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

describe("docs MDX options", () => {
  it("turns the numbered headings of a docs page into steps and highlights its code like a blog post", async () => {
    const { mdxOptions } = docs.docs
    if (typeof mdxOptions !== "function") {
      throw new TypeError("Missing docs MDX options")
    }
    const { rehypePlugins, remarkPlugins } = await mdxOptions("bundler")
    const plugins = (remarkPlugins ?? []).map((plugin) => (Array.isArray(plugin) ? plugin[0] : plugin))

    expect(plugins.indexOf(remarkSteps)).toBeGreaterThan(plugins.indexOf(remarkHeading))
    expect(rehypePlugins).toContainEqual([rehypeCode, expect.objectContaining({ themes: { dark: "github-dark", light: "github-light" } })])
  })
})

describe("plugins", () => {
  it("puts the changelog entries on the page that asks for them", () => {
    expect(config.plugins).toStrictEqual([changelogEntries])
  })
})
