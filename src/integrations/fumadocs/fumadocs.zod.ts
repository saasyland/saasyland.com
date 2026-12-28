import { pageSchema } from "fumadocs-core/source/schema"
import * as zod from "zod"

import { BLOG } from "../../modules/_core/constants/blog"
import { GITHUB } from "../github/github.constants"
import { I18N } from "../use-intl/i18n.constants.ts"
import { FUMADOCS } from "./fumadocs.constants.ts"

const blogDate = zod.union([zod.iso.date(), zod.date()])

const blogFaq = zod.array(zod.object({ answer: zod.string(), question: zod.string() }))

const image = zod.object({ url: zod.string().regex(FUMADOCS.POST_IMAGE) })

const blog = pageSchema
  .extend({
    author: zod.enum(BLOG.AUTHOR),
    date: blogDate,
    excerpt: zod.string().optional(),
    faq: blogFaq.optional(),
    image: zod.string().optional(),
    imageAlt: zod.string().default(""),
    metaDescription: zod.string().optional(),
    metaTitle: zod.string().optional(),
    published: zod.boolean().default(true),
    tags: zod.array(zod.enum(BLOG.TAGS)).default([]),
    title: zod.string(),
    updated: blogDate.optional(),
  })
  .refine(({ date, updated = date }) => new Date(updated).getTime() >= new Date(date).getTime(), {
    error: "updated is earlier than date, the first publication",
    path: ["updated"],
  })
  .refine((post) => !post.image || Boolean(post.imageAlt), {
    error: "image needs an imageAlt that describes the cover",
    path: ["imageAlt"],
  })

const blogMdxElement = zod.object({
  attributes: zod.array(zod.unknown()),
  name: zod
    .string()
    .nullable()
    .transform((name) => name ?? ""),
})

const breadcrumbs = zod.array(zod.object({ name: zod.string(), url: zod.string() }))

const changelogElement = zod.object({ unreleased: zod.string() })

const identifier = zod.object({ type: zod.literal("Identifier") })

const frontmatterField = zod.object({
  computed: zod.literal(false),
  object: identifier.extend({ name: zod.literal(FUMADOCS.FRONTMATTER_SCOPE) }),
  property: identifier.extend({ name: zod.literal(FUMADOCS.FRONTMATTER_FIELD) }),
  type: zod.literal("MemberExpression"),
})

const literal = zod.object({ type: zod.literal("Literal") })

const dataStatement = zod.object({
  expression: zod.union([literal, frontmatterField]),
  type: zod.literal("ExpressionStatement"),
})

const dataProgram = zod.object({ body: zod.tuple([dataStatement]) })

const dataAttribute = zod.object({
  type: zod.literal("mdxJsxAttribute"),
  value: zod.object({ data: zod.object({ estree: dataProgram }) }),
})

const docs = pageSchema.extend({
  metaDescription: zod.string().optional(),
  metaTitle: zod.string().optional(),
  title: zod.string(),
})

const exportedIndex = zod.looseObject({
  docs: zod.unknown(),
  index: zod.unknown(),
  internalDocumentIDStore: zod.unknown(),
  language: zod.literal("multilingual"),
  pinning: zod.unknown(),
  sorting: zod.unknown(),
})

const isoDate = zod.union([zod.string(), zod.date().transform((date) => date.toISOString())])

const line = zod.object({ line: zod.number() })

const localeIndexKind = zod.enum([FUMADOCS.DOCS.INDEX, FUMADOCS.DOCS.PAGES, FUMADOCS.BLOG.INDEX])

const page = zod.object({ locale: zod.enum(I18N.SUPPORTED_LOCALES) })

const result = zod.object({
  breadcrumbs: zod.array(zod.string()).exactOptional(),
  content: zod.string(),
  id: zod.string(),
  table: zod.string().exactOptional(),
  type: zod.enum(["heading", FUMADOCS.SEARCH.PAGE_RESULT, "text"]),
  url: zod.string(),
})

const run = zod.object({
  GITHUB_BASE_REF: zod.string().default(""),
  GITHUB_REF: zod.string().default(""),
  RELEASE_TAG: zod.string().regex(GITHUB.RELEASE_TAG).optional(),
})

const section = zod.string().optional()

const textAttribute = zod.object({ type: zod.literal("mdxJsxAttribute"), value: zod.string().nullable() })

const toc = zod.array(zod.object({ depth: zod.number(), title: zod.string(), url: zod.string() }))

const treeNode = zod.object({
  children: zod.array(zod.unknown()).default([]),
  position: zod.object({ start: line }),
  type: zod.string(),
})

const pageId = zod.string()

const results = zod.array(result)

export const fumadocsZodSchemas = {
  blog,
  blogMdxElement,
  breadcrumbs,
  changelogElement,
  dataAttribute,
  docs,
  exportedIndex,
  image,
  isoDate,
  localeIndexKind,
  page,
  pageId,
  results,
  run,
  section,
  textAttribute,
  toc,
  treeNode,
}
