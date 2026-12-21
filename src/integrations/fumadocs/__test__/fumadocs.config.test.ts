import { applyMdxPreset } from "fumadocs-mdx/config"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import remarkMdx from "remark-mdx"
import remarkParse from "remark-parse"
import { unified } from "unified"
import { describe, expect, it } from "vite-plus/test"

import config from "~/src/integrations/fumadocs/fumadocs.config"
import { BLOG_DIRECTORY, DOCS_DIRECTORY } from "~/src/integrations/fumadocs/fumadocs.indexes"
import { blogSchema } from "~/src/integrations/fumadocs/fumadocs.schema"

import { BLOG_AUTHOR } from "~/src/data/blog"

const COLLECTIONS = readFileSync("src/integrations/fumadocs/fumadocs.collections.ts", "utf8")

const GUIDE = "## 1. Clone the repository\n\nClone the starter.\n\n## 2. Install\n\nInstall the packages.\n"

const compile = async (directory: string) => {
  const { mdxOptions } = config
  const { remarkPlugins } = await applyMdxPreset(typeof mdxOptions === "function" ? await mdxOptions() : mdxOptions)()
  const processor = unified()
    .use(remarkParse)
    .use(remarkMdx)
    .use(remarkPlugins ?? [])

  return processor.run(processor.parse(GUIDE), { path: join(process.cwd(), directory, "guide.en-US.mdx"), value: GUIDE })
}

const step = ({ id, number, title }: { readonly id: string; readonly number: number; readonly title: string }) => ({
  attributes: [{ name: "className", value: "fd-step" }],
  children: [
    { children: [{ value: title }], data: { hProperties: { "data-fd-step": number, id } }, type: "heading" },
    { type: "paragraph" },
  ],
})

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
    expect(config.mdxOptions).toHaveProperty("rehypeCodeOptions", {
      colorReplacements: { "github-dark": { "#6a737d": "#78828c" }, "github-light": { "#e36209": "#c55300" } },
      themes: { dark: "github-dark", light: "github-light" },
    })
    expect(config.mdxOptions).not.toHaveProperty("rehypePlugins")
  })

  it("turns the numbered headings of a docs page into steps, whose ids leave the number out", async () => {
    await expect(compile(`${DOCS_DIRECTORY}/guides`)).resolves.toMatchObject({
      children: [
        { type: "mdxjsEsm" },
        {
          attributes: [{ name: "className", value: "fd-steps" }],
          children: [
            step({ id: "clone-the-repository", number: 1, title: "Clone the repository" }),
            step({ id: "install", number: 2, title: "Install" }),
          ],
        },
      ],
    })
  })

  it("keeps the numbered headings of a blog post and their ids as written", async () => {
    await expect(compile(BLOG_DIRECTORY)).resolves.toMatchObject({
      children: [
        { type: "mdxjsEsm" },
        { children: [{ value: "1. Clone the repository" }], data: { hProperties: { id: "1-clone-the-repository" } }, type: "heading" },
        { type: "paragraph" },
        { children: [{ value: "2. Install" }], data: { hProperties: { id: "2-install" } }, type: "heading" },
        { type: "paragraph" },
      ],
    })
  })
})
