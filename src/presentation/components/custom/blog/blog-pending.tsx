import type { JSX } from "react"

import { useLocation } from "@tanstack/react-router"

import { deLocalizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { BLOG } from "~/src/modules/_core/constants/blog"

import { BlogArchivePending } from "~/src/presentation/components/custom/blog/blog-archive-pending"
import { BlogIndexPending } from "~/src/presentation/components/custom/blog/blog-index-pending"
import { BlogPostPending } from "~/src/presentation/components/custom/blog/blog-post-pending"

import { ROUTES } from "~/src/routes"

const ARCHIVE_PREFIX = `${ROUTES.BLOG.INDEX}/${BLOG.ARCHIVE.PAGE_SEGMENT}/`

export const BlogPending = (): JSX.Element => {
  const pathname = useLocation({ select: (location) => deLocalizePathname(location.pathname) })

  if (pathname === ROUTES.BLOG.INDEX) {
    return <BlogIndexPending />
  }

  if (pathname.startsWith(ARCHIVE_PREFIX)) {
    return <BlogArchivePending />
  }

  return <BlogPostPending />
}
