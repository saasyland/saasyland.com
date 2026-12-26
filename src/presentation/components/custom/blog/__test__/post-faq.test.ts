import type { ReactNode } from "react"

import { type MessageFormatElement, type SelectElement, isSelectElement, parse } from "@formatjs/icu-messageformat-parser"
import { frontmatter } from "fumadocs-core/content/md/frontmatter"
import { readFileSync, readdirSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { CLI_INIT_COMMAND } from "~/src/data/cli"
import { FEATURE_STATUS, type FeatureStatus } from "~/src/data/navigation.constants"

import { formatPostRichText, formatPostText } from "~/src/lib/blog/post-text"
import { codeUnitOrder } from "~/src/lib/collections/sort-order"

const BLOG_DIR = "content/blog"
const POST_EXTENSION = ".mdx"
const POST_FAQ = "<PostFaq entries={frontmatter.faq} />"
const LOCALE_PATTERN = /\.(?<locale>[a-z]{2}-[A-Z]{2})\.mdx$/u
const STATUS_ARGUMENTS = ["generation", "billingGeneration", "affiliateProgram"] as const
const OTHER_OPTION = "other"

const entrySchema = zod.object({ answer: zod.string(), question: zod.string() })

const postSchema = zod.object({
  description: zod.string(),
  excerpt: zod.string().default(""),
  faq: zod.array(entrySchema),
  title: zod.string(),
})

const posts = readdirSync(BLOG_DIR)
  .filter((file) => file.endsWith(POST_EXTENSION))
  .map((file) => {
    const source = readFileSync(`${BLOG_DIR}/${file}`, "utf8")
    const { content, data } = frontmatter(source)
    const { description, excerpt, faq, title } = postSchema.parse(data)

    return { content, description, excerpt, faq, file, locale: LOCALE_PATTERN.exec(file)?.groups?.["locale"] ?? "", title }
  })

type StatusArgument = (typeof STATUS_ARGUMENTS)[number]

const statusSelects = ({ argument, text }: { readonly argument: StatusArgument; readonly text: string }): SelectElement[] =>
  parse(text).filter((node: MessageFormatElement): node is SelectElement => isSelectElement(node) && node.value === argument)

interface StatusFormat {
  readonly argument: StatusArgument
  readonly locale: string
  readonly status: FeatureStatus
  readonly text: string
}

const PRICE_TAGS = { agencyPrice: () => "[agency price]", completePrice: () => "[complete price]", corePrice: () => "[core price]" }

const readableText = (node: ReactNode): string => zod.string().parse(node)

const formatWithStatus = ({ argument, locale, status, text }: StatusFormat): string =>
  readableText(formatPostRichText({ locale, tags: PRICE_TAGS, text, values: { [argument]: status } }))

describe("blog FAQs", () => {
  it.each(posts)("$file writes its FAQ once, in the frontmatter, and renders it with PostFaq", ({ content, faq }) => {
    expect(faq.length).toBeGreaterThan(0)
    expect(content).toContain(POST_FAQ)
    expect(content).not.toContain("<Accordion")
  })

  it.each(posts)("$file formats its title and every question and answer with the values the code defines", ({ faq, locale, title }) => {
    for (const text of [title, ...faq.map(({ question }) => question)]) {
      const formatted = formatPostText({ locale, text })

      expect(formatted).not.toMatch(/[{}`<>]/u)
      expect(formatted).not.toBe("text")
    }

    for (const { answer } of faq) {
      const formatted = readableText(formatPostRichText({ locale, tags: PRICE_TAGS, text: answer }))

      expect(formatted).not.toMatch(/[{}`<>]/u)
      expect(formatted).not.toBe("text")
    }
  })

  it.each(posts)(
    "$file writes its description and excerpt as plain text, because the blog shows them as written",
    ({ description, excerpt }) => {
      for (const text of [description, excerpt]) {
        expect(text).not.toMatch(/[{}]/u)
      }
    },
  )

  it.each(STATUS_ARGUMENTS)("words every sentence that changes with %s for both statuses", (argument) => {
    const texts = posts.flatMap(({ faq, file, locale, title }) =>
      [title, ...faq.flatMap(({ answer, question }) => [question, answer])]
        .filter((text) => statusSelects({ argument, text }).length > 0)
        .map((text) => ({ file, locale, text })),
    )

    expect(texts.length).toBeGreaterThan(0)

    for (const { file, locale, text } of texts) {
      const available = formatWithStatus({ argument, locale, status: FEATURE_STATUS.AVAILABLE, text })
      const arriving = formatWithStatus({ argument, locale, status: FEATURE_STATUS.ARRIVING, text })

      for (const select of statusSelects({ argument, text })) {
        expect(Object.keys(select.options).toSorted(codeUnitOrder), file).toStrictEqual([FEATURE_STATUS.AVAILABLE, OTHER_OPTION])
      }

      expect(available, file).not.toBe(arriving)
      expect(`${available}${arriving}`, file).not.toMatch(/[{}`]/u)
      expect(arriving, file).not.toContain(CLI_INIT_COMMAND)
    }
  })
})
