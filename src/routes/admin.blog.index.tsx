import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import type { Permission } from "~/src/integrations/better-auth/auth.access"
import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { ADMIN_PAGE_CLASS } from "~/src/presentation/theme/layout"

import { blogPostsQuery } from "~/src/lib/blog-posts"
import { pageHead } from "~/src/lib/seo"

import { AdminBlogPending } from "~/src/presentation/components/custom/admin/blog/admin-blog-pending"
import { BlogPostGrid } from "~/src/presentation/components/custom/admin/blog/blog-post-grid"
import { NewPostDialog } from "~/src/presentation/components/custom/admin/blog/new-post-dialog"
import { PageHeader } from "~/src/presentation/components/custom/page-header"

import { ROUTES } from "~/src/routes"

const BlogPage = (): JSX.Element => {
  const t = useTranslations("pages.admin.blog")

  return (
    <div className={ADMIN_PAGE_CLASS}>
      <PageHeader actions={<NewPostDialog />} description={t("description")} title={t("title")} />

      <BlogPostGrid />
    </div>
  )
}

const NAMESPACE = "pages.admin.blog"

const PERMISSION: Permission = { blog: ["read"] }

export const Route = createFileRoute("/admin/blog/")({
  beforeLoad: requirePermission(PERMISSION),
  component: BlogPage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
      context.queryClient.query({ ...blogPostsQuery, staleTime: "static" }),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.ADMIN.BLOG),
  pendingComponent: AdminBlogPending,
  staticData: { namespaces: [NAMESPACE], permission: PERMISSION },
})
