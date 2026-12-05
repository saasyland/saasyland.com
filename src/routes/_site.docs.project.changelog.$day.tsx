import { Suspense } from "react"

import { createFileRoute } from "@tanstack/react-router"

import { docsHead, docsStructuredDataHtml, loadChangelogDay } from "~/src/integrations/fumadocs/fumadocs.docs"

import { changelogDay } from "~/src/presentation/components/custom/changelog-day"
import { DocsNotFound } from "~/src/presentation/components/custom/default-not-found"
import { DocsPagePending } from "~/src/presentation/components/custom/docs-pending"

const ChangelogDayPage = () => {
  const page = Route.useLoaderData()
  const content = changelogDay.useContent(page.path, page)

  return (
    <>
      <script dangerouslySetInnerHTML={docsStructuredDataHtml(page)} type="application/ld+json" />
      <Suspense key={page.path}>{content}</Suspense>
    </>
  )
}

export const Route = createFileRoute("/_site/docs/project/changelog/$day")({
  component: ChangelogDayPage,
  loader: ({ params }) => loadChangelogDay(params.day),
  head: docsHead,
  notFoundComponent: DocsNotFound,
  pendingComponent: DocsPagePending,
})
