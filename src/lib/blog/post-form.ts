import { parse } from "yaml"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { BLOG } from "~/src/modules/_core/constants/blog"
import type { Blog } from "~/src/modules/_core/types/blog"
import type { LocalizedText } from "~/src/modules/_core/types/localized-text"
import { blogZodSchemas } from "~/src/modules/_core/zod/blog"

import { formatPost, joinPost, mergeEditedBody, splitPost, writeFrontmatter } from "~/src/lib/blog/post-mdx"
import { isFilled } from "~/src/lib/forms/localized-form"

export const postFormValues = ({
  files,
  today,
}: {
  readonly files: LocalizedText["localizedText"]
  readonly today: string
}): Blog["postForm"] => {
  const posts = I18N.SUPPORTED_LOCALES.flatMap((locale) => {
    const source = files[locale]
    if (source) {
      const { body, frontmatter } = splitPost(source)

      return [{ body, frontmatter: blogZodSchemas.postFrontmatter.safeParse(parse(frontmatter)).data ?? {}, locale }]
    }

    return []
  })
  const [shared] = posts

  const textsOf = (text: Blog["postText"]): LocalizedText["localizedText"] =>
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
  readonly edited: ReadonlySet<I18n["locale"]>
  readonly files: LocalizedText["localizedText"]
  readonly today: string
  readonly values: Blog["postForm"]
}

const changedSource = async ({ edit, locale }: { readonly edit: PostEdit; readonly locale: I18n["locale"] }) => {
  const { edited, files, today, values } = edit

  const original = files[locale]

  const isNew = !original
  if (isNew && !isFilled({ locale, value: values.title })) {
    return []
  }

  const { body, frontmatter } = splitPost(original ?? "")
  const fields = {
    ...Object.fromEntries(BLOG.POST_TEXTS.map((text) => [text, values[text][locale]])),
    ...(isNew && { author: BLOG.DEFAULT_AUTHOR }),
    date: values.date,
    image: values.image,
    tags: values.tags,
    ...(values.revision && { updated: today }),
  }
  const draft = { edited: values.body[locale] ?? "", normalized: values.normalizedBody[locale] ?? body, original: body }
  const source = await formatPost(
    joinPost({
      body: edited.has(locale) ? mergeEditedBody(draft) : body,
      frontmatter: writeFrontmatter({ fields, frontmatter, quoted: BLOG.POST_TEXTS }),
    }),
  )

  return source === original ? [] : [[locale, source] as const]
}

export const changedSources = async (edit: PostEdit): Promise<LocalizedText["localizedText"]> => {
  const entries = await Promise.all(I18N.SUPPORTED_LOCALES.map((locale) => changedSource({ edit, locale })))

  return Object.fromEntries(entries.flat())
}
