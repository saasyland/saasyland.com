import { createFileRoute, notFound, redirect } from "@tanstack/react-router"

import { changelogPageOf, changelogPagePath } from "~/src/integrations/fumadocs/fumadocs.changelog-page"
import { docsHead } from "~/src/integrations/fumadocs/fumadocs.docs"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { docsPageLink } from "~/src/lib/docs/docs-link"

import { DocsNotFound } from "~/src/presentation/components/custom/docs/docs-not-found"

export const Route = createFileRoute("/_site/docs/project/changelog/$day")({
  beforeLoad: async ({ params }) => {
    const { CHANGELOG_DAYS } = await import("virtual:changelog-pages")
    const days = CHANGELOG_DAYS[getCurrentLocale()]

    if (days.includes(params.day)) {
      const page = changelogPageOf(days.indexOf(params.day))

      throw redirect({ ...docsPageLink(changelogPagePath(page)), hash: params.day, statusCode: HTTP_STATUS.MOVED_PERMANENTLY })
    }

    throw notFound()
  },

  head: docsHead,
  notFoundComponent: DocsNotFound,
})
