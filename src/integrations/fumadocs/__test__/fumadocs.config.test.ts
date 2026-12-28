import { applyMdxPreset } from "fumadocs-mdx/config"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import remarkMdx from "remark-mdx"
import remarkParse from "remark-parse"
import { unified } from "unified"
import { describe, expect, it } from "vite-plus/test"

import config from "~/src/integrations/fumadocs/fumadocs.config"
import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import { fumadocsZodSchemas } from "~/src/integrations/fumadocs/fumadocs.zod"

import { BLOG } from "~/src/modules/_core/constants/blog"

const COLLECTIONS = readFileSync("src/integrations/fumadocs/fumadocs.collections.ts", "utf8")

const GUIDE = "## 1. Clone the repository\n\nClone the starter.\n\n## 2. Install\n\nInstall the packages.\n"

const mdxPreset = async () => {
  const { mdxOptions } = config

  return applyMdxPreset(typeof mdxOptions === "function" ? await mdxOptions() : mdxOptions)()
}

const highlight = async (code: string) => {
  const { rehypePlugins } = await mdxPreset()
  const block = {
    children: [
      {
        children: [
          { children: [{ type: "text", value: code }], properties: { className: ["language-ts"] }, tagName: "code", type: "element" },
        ],
        properties: {},
        tagName: "pre",
        type: "element",
      },
    ],
    type: "root",
  }

  return unified()
    .use(rehypePlugins ?? [])
    .run(block)
}

const compile = async (directory: string) => {
  const { remarkPlugins } = await mdxPreset()
  const processor = unified()
    .use(remarkParse)
    .use(remarkMdx)
    .use(remarkPlugins ?? [])

  return processor.run(processor.parse(GUIDE), { path: join(process.cwd(), directory, "guide.en-US.mdx"), value: GUIDE })
}

const token = ({ dark, light, text }: { readonly dark: string; readonly light: string; readonly text: string }) =>
  `<span style="--shiki-dark:${dark};--shiki-light:${light}">${text}</span>`

const step = ({ id, number, title }: { readonly id: string; readonly number: number; readonly title: string }) => ({
  attributes: [{ name: "className", value: "fd-step" }],
  children: [
    { children: [{ value: title }], data: { hProperties: { "data-fd-step": number, id } }, type: "heading" },
    { type: "paragraph" },
  ],
})

describe("content schema", () => {
  it("compiles the documentation and blog from the directories the content indexes read", () => {
    expect(COLLECTIONS).toContain(`base: "../../../${FUMADOCS.DOCS.DIRECTORY}"`)
    expect(COLLECTIONS).toContain(`base: "../../../${FUMADOCS.BLOG.DIRECTORY}"`)
  })

  it("accepts dates, defaults published posts and rejects incomplete FAQs", () => {
    expect(
      fumadocsZodSchemas.blog.parse({ author: BLOG.AUTHOR.PIOTR_BOROWIECKI, date: new Date("2026-09-01"), title: "Release" }),
    ).toMatchObject({
      published: true,
    })
    expect(
      fumadocsZodSchemas.blog.safeParse({
        author: BLOG.AUTHOR.PIOTR_BOROWIECKI,
        date: "2026-09-01",
        faq: [{ question: "Why?" }],
        title: "Release",
      }).success,
    ).toBe(false)
  })
})

describe("MDX options", () => {
  it("highlights code with the GitHub themes, in readable colours for comments and members and the text colour for punctuation, and adds no rehype plugin", () => {
    const comment = { color: "#78828c" }
    const member = { color: "#c55300" }
    const darkText = { color: "#e1e4e8" }
    const lightText = { color: "#24292e" }

    expect(config.mdxOptions).toMatchObject({
      rehypeCodeOptions: {
        themes: {
          dark: {
            id: "github-dark",
            style: {
              syntax: {
                comment,
                "comment.doc": comment,
                "comment.documentation": comment,
                keyword: { color: "#f97583" },
                "punctuation.bracket": darkText,
                "punctuation.delimiter": darkText,
              },
            },
          },
          light: {
            id: "github-light",
            style: {
              syntax: {
                keyword: { color: "#d73a49" },
                "punctuation.bracket": lightText,
                "punctuation.delimiter": lightText,
                "punctuation.list_marker": member,
                "variable.member": member,
              },
            },
          },
        },
      },
    })
    expect(config.mdxOptions).not.toHaveProperty("rehypePlugins")
  })

  it("puts neighbouring code of one colour in one element", async () => {
    const tokens = [
      token({ dark: "#f97583", light: "#d73a49", text: "export const " }),
      token({ dark: "#e1e4e8", light: "#24292e", text: "open " }),
      token({ dark: "#f97583", light: "#d73a49", text: "= " }),
      token({ dark: "#b392f0", light: "#6f42c1", text: "load" }),
      token({ dark: "#e1e4e8", light: "#24292e", text: "(({ url }), " }),
      token({ dark: "#79b8ff", light: "#005cc5", text: "1" }),
      token({ dark: "#e1e4e8", light: "#24292e", text: ")" }),
    ]
    const html = JSON.stringify(`<span class="line">${tokens.join("")}</span>\n<span class="line"></span>`)

    await expect(highlight("export const open = load(({ url }), 1)\n\n")).resolves.toMatchObject({
      children: [
        { children: [{ children: [{ attributes: [{ value: { value: `{__html:${html}}` } }], name: "code" }], tagName: "pre" }] },
        { type: "mdxjsEsm" },
      ],
    })
  })

  it("turns the numbered headings of a docs page into steps, whose ids leave the number out", async () => {
    await expect(compile(`${FUMADOCS.DOCS.DIRECTORY}/guides`)).resolves.toMatchObject({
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
    await expect(compile(FUMADOCS.BLOG.DIRECTORY)).resolves.toMatchObject({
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
