import { parse } from "yaml"
import * as zod from "zod"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { LOCALIZED_TEXT_MAX_LENGTH } from "~/src/modules/_core/constants/localized-text"
import type { LocalizedText } from "~/src/modules/_core/utils/localized-text"
import { localeField } from "~/src/modules/_core/utils/zod-fields"

import { BLOG_AUTHOR, BLOG_TAGS } from "~/src/data/blog"

import { formatPost, joinPost, mergeEditedBody, splitPost, writeFrontmatter } from "~/src/lib/blog/post-mdx"
import { isFilled } from "~/src/lib/forms/localized-form"

const POST_TEXTS = ["title", "description", "excerpt", "metaTitle", "metaDescription", "imageAlt"] as const

export type PostText = (typeof POST_TEXTS)[number]

const frontmatterSchema = zod
  .object({
    date: zod.string(),
    description: zod.string(),
    excerpt: zod.string(),
    image: zod.string(),
    imageAlt: zod.string(),
    metaDescription: zod.string(),
    metaTitle: zod.string(),
    tags: zod.array(zod.enum(BLOG_TAGS)),
    title: zod.string(),
  })
  .partial()

const postTextSchema = zod.partialRecord(localeField, zod.string().max(LOCALIZED_TEXT_MAX_LENGTH, { error: "tooLong" }))

export const postFormSchema = zod.object({
  body: zod.partialRecord(localeField, zod.string()),
  date: zod.iso.date({ error: "dateInvalid" }),
  description: postTextSchema,
  excerpt: postTextSchema,
  image: zod.string().regex(/^(?:\/\S+)?$/u, { error: "imageInvalid" }),
  imageAlt: postTextSchema,
  metaDescription: postTextSchema,
  metaTitle: postTextSchema,
  normalizedBody: zod.partialRecord(localeField, zod.string()),
  revision: zod.boolean(),
  tags: zod.array(zod.enum(BLOG_TAGS)),
  title: postTextSchema.refine((title) => isFilled({ locale: I18N.DEFAULT_LOCALE, value: title }), {
    error: "titleRequired",
    path: [I18N.DEFAULT_LOCALE],
  }),
})

export type PostFormValues = zod.input<typeof postFormSchema>

export const postFormValues = ({ files, today }: { readonly files: LocalizedText; readonly today: string }): PostFormValues => {
  const posts = I18N.SUPPORTED_LOCALES.flatMap((locale) => {
    const source = files[locale] ?? ""
    if (source === "") {
      return []
    }

    const { body, frontmatter } = splitPost(source)

    return [{ body, frontmatter: frontmatterSchema.safeParse(parse(frontmatter)).data ?? {}, locale }]
  })
  const [shared] = posts

  const textsOf = (text: PostText): LocalizedText =>
    Object.fromEntries(posts.map(({ frontmatter, locale }) => [locale, frontmatter[text] ?? ""]))

  return {
    body: Object.fromEntries(posts.map(({ body, locale }) => [locale, body])),
    date: shared?.frontmatter.date ?? today,
    description: textsOf("description"),
    excerpt: textsOf("excerpt"),
    image: shared?.frontmatter.image ?? "",
    imageAlt: textsOf("imageAlt"),
    metaDescription: textsOf("metaDescription"),
    metaTitle: textsOf("metaTitle"),
    normalizedBody: {},
    revision: false,
    tags: shared?.frontmatter.tags ?? [],
    title: textsOf("title"),
  }
}

interface PostEdit {
  readonly edited: ReadonlySet<SupportedLocale>
  readonly files: LocalizedText
  readonly today: string
  readonly values: PostFormValues
}

const changedSource = async ({ edit, locale }: { readonly edit: PostEdit; readonly locale: SupportedLocale }) => {
  const { edited, files, today, values } = edit

  const original = files[locale] ?? ""

  const isNew = original === ""
  if (isNew && !isFilled({ locale, value: values.title })) {
    return []
  }

  const { body, frontmatter } = splitPost(original)
  const fields = {
    ...Object.fromEntries(POST_TEXTS.map((text) => [text, values[text][locale]])),
    ...(isNew && { author: BLOG_AUTHOR.PIOTR_BOROWIECKI }),
    date: values.date,
    image: values.image,
    tags: values.tags,
    ...(values.revision && { updated: today }),
  }
  const draft = { edited: values.body[locale] ?? "", normalized: values.normalizedBody[locale] ?? body, original: body }
  const source = await formatPost(
    joinPost({
      body: edited.has(locale) ? mergeEditedBody(draft) : body,
      frontmatter: writeFrontmatter({ fields, frontmatter, quoted: POST_TEXTS }),
    }),
  )

  return source === original ? [] : [[locale, source] as const]
}

export const changedSources = async (edit: PostEdit): Promise<LocalizedText> => {
  const entries = await Promise.all(I18N.SUPPORTED_LOCALES.map((locale) => changedSource({ edit, locale })))

  return Object.fromEntries(entries.flat())
}
