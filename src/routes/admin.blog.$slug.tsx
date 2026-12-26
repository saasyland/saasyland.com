import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute, linkOptions } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { READ_OUTCOME } from "~/src/modules/_core/constants/outcome"

import { postUrl } from "~/src/lib/blog/blog-link"
import { postEditorQuery } from "~/src/lib/blog/post-editor"
import { isoDate } from "~/src/lib/blog/post-mdx"
import { recordHead } from "~/src/lib/seo/not-found"

import { AdminPostEditorPending } from "~/src/presentation/components/custom/admin/blog/admin-post-editor-pending"
import { PostEditor } from "~/src/presentation/components/custom/admin/blog/post-editor"
import { PostEditorUnconfigured } from "~/src/presentation/components/custom/admin/blog/post-editor-unconfigured"
import { PageHeader } from "~/src/presentation/components/custom/page/page-header"

import { ROUTES } from "~/src/routes"

const NEW_DRAFT = "new"

const PostEditorPage = (): JSX.Element => {
  const t = useTranslations("pages.admin.blog.editor")

  const { slug } = Route.useParams()

  const { data, dataUpdatedAt } = useSuspenseQuery(postEditorQuery({ slug }))

  if (data.outcome === READ_OUTCOME.UNCONFIGURED) {
    return (
      <div className="flex w-full flex-col space-y-8">
        <PageHeader back={{ label: t("back"), link: linkOptions({ to: ROUTES.ADMIN.BLOG }) }} description={postUrl(slug)} title={slug} />
        <PostEditorUnconfigured />
      </div>
    )
  }

  return <PostEditor key={data.head ?? NEW_DRAFT} post={data} today={isoDate(new Date(dataUpdatedAt))} />
}

const NAMESPACES = ["pages.admin.blog", "pages.blog"] as const

export const Route = createFileRoute("/admin/blog/$slug")({
  ssr: "data-only",
  beforeLoad: requirePermission({ blog: ["update"] }),
  component: PostEditorPage,

  loader: async ({ context, params }) => {
    const locale = getCurrentLocale()
    await Promise.all([
      preloadNamespaces({ locale, namespaces: NAMESPACES, queryClient: context.queryClient }),
      context.queryClient.query({ ...postEditorQuery({ slug: params.slug }), staleTime: "static" }),
    ])

    return { locale, pathname: `${ROUTES.ADMIN.BLOG}/${params.slug}`, title: params.slug }
  },

  head: recordHead(ROUTES.ADMIN.BLOG),
  pendingComponent: AdminPostEditorPending,
  staticData: { namespaces: NAMESPACES },
})
