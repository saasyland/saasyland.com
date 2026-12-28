import * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { BLOG } from "~/src/modules/_core/constants/blog"
import { LOCALIZED_TEXT } from "~/src/modules/_core/constants/localized-text"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"

import { isFilled } from "~/src/lib/forms/localized-form"

const POST_FILE_MAX_LENGTH = 200_000

const localizedBody = zod.partialRecord(fieldsZodSchemas.locale, zod.string())

const localizedText = zod.partialRecord(fieldsZodSchemas.locale, zod.string().max(LOCALIZED_TEXT.MAX_LENGTH, { error: "tooLong" }))

const sha = zod.string().regex(/^[\da-f]{40}$/u)

const tags = zod.array(zod.enum(BLOG.TAGS))

const postForm = zod.object({
  body: localizedBody,
  date: zod.iso.date({ error: "dateInvalid" }),
  description: localizedText,
  excerpt: localizedText,
  image: zod.string().regex(/^(?:\/\S+)?$/u, { error: "imageInvalid" }),
  imageAlt: localizedText,
  metaDescription: localizedText,
  metaTitle: localizedText,
  normalizedBody: localizedBody,
  revision: zod.boolean(),
  tags,
  title: localizedText.refine((title) => isFilled({ locale: I18N.DEFAULT_LOCALE, value: title }), {
    error: "titleRequired",
    path: [I18N.DEFAULT_LOCALE],
  }),
})

const postFrontmatter = zod
  .object({
    date: zod.string(),
    description: zod.string(),
    excerpt: zod.string(),
    image: zod.string(),
    imageAlt: zod.string(),
    metaDescription: zod.string(),
    metaTitle: zod.string(),
    tags,
    title: zod.string(),
  })
  .partial()

const postSlug = zod.object({ slug: fieldsZodSchemas.slug })

const publishPost = zod.object({ head: sha, slug: fieldsZodSchemas.slug })

const savePostDraft = zod.object({
  files: zod
    .partialRecord(fieldsZodSchemas.locale, zod.string().min(1).max(POST_FILE_MAX_LENGTH))
    .refine((files) => Object.keys(files).some(Boolean)),
  head: sha.optional(),
  slug: fieldsZodSchemas.slug,
})

const author = zod.enum(BLOG.AUTHOR)

const postDate = zod.coerce.date()

export const blogZodSchemas = {
  author,
  postDate,
  postForm,
  postFrontmatter,
  postSlug,
  publishPost,
  savePostDraft,
}
