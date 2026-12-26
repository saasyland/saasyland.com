import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { blogPostsQuery } from "~/src/lib/blog/blog-posts"

import { BlogPostActions } from "~/src/presentation/components/custom/admin/blog/blog-post-actions"
import { BLOG_POST_GRID_ID, useBlogPostColumns } from "~/src/presentation/components/custom/admin/blog/blog-post-columns"
import { DataGrid } from "~/src/presentation/components/custom/data-grid/data-grid"

export const BlogPostGrid = (): JSX.Element => {
  const t = useTranslations("pages.admin.blog")
  const columns = useBlogPostColumns()

  const posts = useSuspenseQuery(blogPostsQuery).data

  return (
    <DataGrid
      columns={columns}
      data={posts}
      empty={t("table.empty")}
      emptyDescription={t("table.emptyDescription")}
      id={BLOG_POST_GRID_ID}
      label={t("title")}
      rowActions={BlogPostActions}
      search={t("table.search")}
    />
  )
}
