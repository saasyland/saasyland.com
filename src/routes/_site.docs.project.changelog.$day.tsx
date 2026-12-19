import { createFileRoute, notFound, redirect } from "@tanstack/react-router"

import { docsHead } from "~/src/integrations/fumadocs/fumadocs.docs"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { changelogPageOf, changelogPagePath } from "~/src/lib/changelog-page"

import { DocsNotFound } from "~/src/presentation/components/custom/docs/docs-not-found"

import { ROUTES } from "~/src/routes"

export const Route = createFileRoute("/_site/docs/project/changelog/$day")({
  beforeLoad: async ({ params }) => {
    const { CHANGELOG_DAYS } = await import("virtual:changelog-pages")
    const days = CHANGELOG_DAYS[getCurrentLocale()]

    if (!days.includes(params.day)) {
      throw notFound()
    }

    const page = changelogPageOf(days.indexOf(params.day))

    throw redirect({
      hash: params.day,
      params: { _splat: changelogPagePath(page).slice(`${ROUTES.DOCS.INDEX}/`.length) },
      statusCode: HTTP_STATUS.MOVED_PERMANENTLY,
      to: "/docs/$",
    })
  },

  head: docsHead,
  notFoundComponent: DocsNotFound,
})
