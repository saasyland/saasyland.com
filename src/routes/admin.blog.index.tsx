import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { blogPostsQuery } from "~/src/lib/blog/blog-posts"
import { pageHead } from "~/src/lib/seo/page-head"

import { AdminBlogPending } from "~/src/presentation/components/custom/admin/blog/admin-blog-pending"
import { BlogPostGrid } from "~/src/presentation/components/custom/admin/blog/blog-post-grid"
import { NewPostDialog } from "~/src/presentation/components/custom/admin/blog/new-post-dialog"
import { PageHeader } from "~/src/presentation/components/custom/page/page-header"

import { ADMIN_PAGE_CLASS } from "~/src/presentation/styles/classes/page"

const BlogPage = (): JSX.Element => {
  const t = useTranslations("pages.admin.blog")

  return (
    <div className={ADMIN_PAGE_CLASS}>
      <PageHeader actions={<NewPostDialog />} description={t("description")} title={t("title")} />

      <BlogPostGrid />
    </div>
  )
}

export const Route = createFileRoute("/admin/blog/")({
  beforeLoad: requirePermission({ blog: ["read"] }),
  component: BlogPage,

  loader: async ({ context }) => {
    await context.queryClient.query({ ...blogPostsQuery, staleTime: "static" })
  },

  head: pageHead,
  pendingComponent: AdminBlogPending,
  staticData: { namespace: NAMESPACES.PAGES.ADMIN.BLOG },
})
