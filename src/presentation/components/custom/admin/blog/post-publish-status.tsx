import type { JSX } from "react"

import { useQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { GITHUB } from "~/src/integrations/github/github.constants"

import { branchUrl, publishStatusQuery } from "~/src/lib/blog/post-editor"

import { Card, CardContent, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { PostPublishLink } from "~/src/presentation/components/custom/admin/blog/post-publish-link"
import { PostPublishPullRequest } from "~/src/presentation/components/custom/admin/blog/post-publish-pull-request"
import { PostPublishStep } from "~/src/presentation/components/custom/admin/blog/post-publish-step"
import { PostPublishWaiting } from "~/src/presentation/components/custom/admin/blog/post-publish-waiting"

import { ROUTES } from "~/src/routes"

const PUBLISH_STATUS_POLL_MS = 30_000

const route = getRouteApi(ROUTES.ADMIN.BLOG.POST)

export const PostPublishStatus = ({ hasDraft }: { readonly hasDraft: boolean }): JSX.Element => {
  const t = useTranslations("pages.admin.blog.editor.status")

  const { slug } = route.useParams()

  const { data, isPending } = useQuery({
    ...publishStatusQuery({ slug }),
    refetchInterval: (query) => (query.state.data?.pullRequest?.isMerged === false ? PUBLISH_STATUS_POLL_MS : false),
  })
  const pullRequest = data?.pullRequest

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ol aria-busy={isPending} className="flex flex-col gap-4">
          <PostPublishStep label={t("draft")} state={hasDraft ? GITHUB.POST_PUBLISH_STEP.DONE : GITHUB.POST_PUBLISH_STEP.WAITING}>
            <span>{hasDraft ? t("draftSaved") : t("draftNone")}</span>
            {hasDraft && <PostPublishLink href={branchUrl(slug)}>{t("openBranch")}</PostPublishLink>}
          </PostPublishStep>
          {pullRequest ? <PostPublishPullRequest pullRequest={pullRequest} /> : <PostPublishWaiting isLoading={isPending} />}
        </ol>
      </CardContent>
    </Card>
  )
}
