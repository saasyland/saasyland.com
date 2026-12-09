import { pageSchema } from "fumadocs-core/source/schema"
import * as zod from "zod"

import { BLOG_AUTHOR, BLOG_TAGS } from "../../data/blog"

const blogDateSchema = zod.union([zod.iso.date(), zod.date()])

const blogFaqSchema = zod.array(zod.object({ answer: zod.string(), question: zod.string() }))

export const docsSchema = pageSchema.extend({
  metaDescription: zod.string().optional(),
  metaTitle: zod.string().optional(),
  title: zod.string(),
})

export const blogSchema = pageSchema
  .extend({
    author: zod.enum(BLOG_AUTHOR),
    date: blogDateSchema,
    excerpt: zod.string().optional(),
    faq: blogFaqSchema.optional(),
    image: zod.string().optional(),
    imageAlt: zod.string().default(""),
    metaDescription: zod.string().optional(),
    metaTitle: zod.string().optional(),
    published: zod.boolean().default(true),
    tags: zod.array(zod.enum(BLOG_TAGS)).optional(),
    title: zod.string(),
    updated: blogDateSchema.optional(),
  })
  .refine(({ date, updated }) => updated === undefined || new Date(updated).getTime() >= new Date(date).getTime(), {
    error: "updated is earlier than date, the first publication",
    path: ["updated"],
  })
  .refine(({ image, imageAlt }) => image === undefined || imageAlt.length > 0, {
    error: "image needs an imageAlt that describes the cover",
    path: ["imageAlt"],
  })
