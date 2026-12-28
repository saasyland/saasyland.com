import { createFileRoute } from "@tanstack/react-router"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { blogFeedLink } from "~/src/lib/seo/feed"
import { loadPageTexts } from "~/src/lib/seo/page-head"

import { BlogPending } from "~/src/presentation/components/custom/blog/blog-pending"

import docsCss from "~/src/presentation/styles/docs.css?url"

export const Route = createFileRoute("/_site/_marketing/blog")({
  head: async ({ match }) => {
    const { title } = await loadPageTexts({ namespace: NAMESPACES.PAGES.BLOG, queryClient: match.context.queryClient })

    return { links: [{ href: docsCss, rel: "stylesheet" }, blogFeedLink({ locale: getCurrentLocale(), title })] }
  },

  pendingComponent: BlogPending,
  staticData: { namespace: NAMESPACES.PAGES.BLOG, sharedNamespaces: [NAMESPACES.FUMADOCS] },
})
