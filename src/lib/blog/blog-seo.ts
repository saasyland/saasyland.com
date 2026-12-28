import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { BLOG } from "~/src/modules/_core/constants/blog"
import type { Blog } from "~/src/modules/_core/types/blog"
import type { Seo } from "~/src/modules/_core/types/seo"

import type { useBlogAuthor } from "~/src/hooks/blog/use-blog-author"

import { blogAuthorPath } from "~/src/lib/blog/blog-archive"
import { absoluteUrl, localizedUrl } from "~/src/lib/seo/seo"

import { APP_URL } from "~/src/presentation/branding"

const ITEM_LIST_ORDER_DESCENDING = "https://schema.org/ItemListOrderDescending"

export const pageAuthor = (author: Blog["author"]): Seo["pageAuthor"] => ({
  name: BLOG.AUTHORS[author].name,
  pathname: blogAuthorPath(author),
})

export const authorNode = ({
  author: { id, image, name, profiles, role },
  locale,
}: {
  readonly author: ReturnType<typeof useBlogAuthor>
  readonly locale: I18n["locale"]
}) => {
  const url = localizedUrl({ baseUrl: APP_URL, locale, pathname: blogAuthorPath(id) })

  return {
    "@id": `${url}#person`,
    "@type": "Person",
    image: absoluteUrl({ baseUrl: APP_URL, path: image }),
    jobTitle: role,
    name,
    sameAs: profiles.map((profile) => profile.url),
    url,
  }
}

export const postListNode = ({
  id,
  offset,
  posts,
  total,
}: {
  readonly id: string
  readonly offset: number
  readonly posts: readonly Pick<Fumadocs["blogPostSummary"], "title" | "url">[]
  readonly total: number
}): Seo["structuredData"] => ({
  "@id": id,
  "@type": "ItemList",
  itemListElement: posts.map((post, index) => ({
    "@type": "ListItem",
    name: post.title,
    position: offset + index + 1,
    url: absoluteUrl({ baseUrl: APP_URL, path: post.url }),
  })),
  itemListOrder: ITEM_LIST_ORDER_DESCENDING,
  numberOfItems: total,
})
