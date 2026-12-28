import { useLoaderData } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { BLOG } from "~/src/modules/_core/constants/blog"
import type { Blog } from "~/src/modules/_core/types/blog"

export const useBlogAuthor = () => {
  const t = useTranslations("pages.blog.authors")

  const id = useLoaderData({ select: (page): Blog["author"] => page?.author ?? BLOG.DEFAULT_AUTHOR, strict: false })

  const authors = {
    [BLOG.AUTHOR.PIOTR_BOROWIECKI]: {
      ...BLOG.AUTHORS[BLOG.AUTHOR.PIOTR_BOROWIECKI],
      bio: t("piotr-borowiecki.bio"),
      role: t("piotr-borowiecki.role"),
    },
  }

  return { ...authors[id], id }
}
