import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { recordHead } from "~/src/lib/not-found"
import { postEditorQuery } from "~/src/lib/post-editor"
import { isoDate } from "~/src/lib/post-mdx"

import { AdminPageHeader } from "~/src/presentation/components/custom/admin/admin-page-header"
import { AdminPostEditorPending } from "~/src/presentation/components/custom/admin/blog-pending"
import { PostEditor } from "~/src/presentation/components/custom/admin/blog/post-editor"
import { PostEditorUnconfigured } from "~/src/presentation/components/custom/admin/blog/post-editor-unconfigured"

import { ROUTES } from "~/src/routes"

const NEW_DRAFT = "new"

const PostEditorPage = (): JSX.Element => {
  const t = useTranslations("pages.admin.blog.editor")

  const { slug } = Route.useParams()

  const { data, dataUpdatedAt } = useSuspenseQuery(postEditorQuery({ slug }))

  if (!data.configured) {
    return (
      <div className="flex w-full flex-col space-y-8">
        <AdminPageHeader back={{ label: t("back"), to: ROUTES.ADMIN.BLOG }} description={`${ROUTES.BLOG.INDEX}/${slug}`} title={slug} />
        <PostEditorUnconfigured />
      </div>
    )
  }

  return <PostEditor data={data} key={data.head ?? NEW_DRAFT} slug={slug} today={isoDate(new Date(dataUpdatedAt))} />
}

const NAMESPACES = ["pages.admin.blog", "pages.blog"] as const

export const Route = createFileRoute("/admin/blog/$slug")({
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
  ssr: "data-only",
  staticData: { namespaces: NAMESPACES },
})
