import type { ReactNode } from "react"

import { type MessageFormatElement, type SelectElement, isSelectElement, parse } from "@formatjs/icu-messageformat-parser"
import { frontmatter } from "fumadocs-core/content/md/frontmatter"
import { readFileSync, readdirSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { CLI } from "~/src/modules/_core/constants/cli"
import { FEATURE } from "~/src/modules/_core/constants/feature"
import type { Feature } from "~/src/modules/_core/types/feature"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { formatPostRichText, formatPostText } from "~/src/lib/blog/post-text"
import { codeUnitOrder } from "~/src/lib/collections/sort-order"

const POST_FAQ = "<PostFaq entries={frontmatter.faq} />"
const LOCALE_PATTERN = /\.(?<locale>[a-z]{2}-[A-Z]{2})\.mdx$/u
const STATUS_ARGUMENTS = ["generation", "billingGeneration", "affiliateProgram"] as const
const OTHER_OPTION = "other"

const posts = readdirSync(FUMADOCS.BLOG.DIRECTORY)
  .filter((file) => file.endsWith(FUMADOCS.MDX_EXTENSION))
  .map((file) => {
    const source = readFileSync(`${FUMADOCS.BLOG.DIRECTORY}/${file}`, "utf8")
    const { content, data } = frontmatter(source)
    const { description, excerpt, faq, title } = testingZodSchemas.faqPost.parse(data)

    return {
      content,
      description,
      excerpt,
      faq,
      file,
      locale: fieldsZodSchemas.locale.parse(LOCALE_PATTERN.exec(file)?.groups?.["locale"]),
      title,
    }
  })

type StatusArgument = (typeof STATUS_ARGUMENTS)[number]

const statusSelects = ({ argument, text }: { readonly argument: StatusArgument; readonly text: string }): SelectElement[] =>
  parse(text).filter((node: MessageFormatElement): node is SelectElement => isSelectElement(node) && node.value === argument)

const PRICE_TAGS = { agencyPrice: () => "[agency price]", completePrice: () => "[complete price]", corePrice: () => "[core price]" }

const readableText = (node: ReactNode): string => testingZodSchemas.text.parse(node)

const formatWithStatus = ({
  argument,
  locale,
  status,
  text,
}: {
  readonly argument: StatusArgument
  readonly locale: I18n["locale"]
  readonly status: Feature["status"]
  readonly text: string
}): string => readableText(formatPostRichText({ locale, tags: PRICE_TAGS, text, values: { [argument]: status } }))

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
      const available = formatWithStatus({ argument, locale, status: FEATURE.STATUS.AVAILABLE, text })
      const arriving = formatWithStatus({ argument, locale, status: FEATURE.STATUS.ARRIVING, text })

      for (const select of statusSelects({ argument, text })) {
        expect(Object.keys(select.options).toSorted(codeUnitOrder), file).toStrictEqual([FEATURE.STATUS.AVAILABLE, OTHER_OPTION])
      }

      expect(available, file).not.toBe(arriving)
      expect(`${available}${arriving}`, file).not.toMatch(/[{}`]/u)
      expect(arriving, file).not.toContain(CLI.LINE.INIT.command)
    }
  })
})
