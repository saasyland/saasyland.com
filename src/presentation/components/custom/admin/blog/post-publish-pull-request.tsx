import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { GITHUB } from "~/src/integrations/github/github.constants"

import type { Blog } from "~/src/modules/_core/types/blog"

import { publishChecksStep } from "~/src/lib/blog/post-publish"

import { PostPublishLink } from "~/src/presentation/components/custom/admin/blog/post-publish-link"
import { PostPublishStep } from "~/src/presentation/components/custom/admin/blog/post-publish-step"

interface PostPublishPullRequestProps {
  readonly pullRequest: Blog["publishPullRequest"]
}

export const PostPublishPullRequest = ({ pullRequest }: PostPublishPullRequestProps): JSX.Element => {
  const t = useTranslations("pages.admin.blog.editor.status")

  const { checks, isMerged, number, state, url } = pullRequest
  const isOpen = isMerged || state === GITHUB.PULL_REQUEST.STATE.OPEN

  return (
    <>
      <PostPublishStep label={t("pullRequest")} state={isOpen ? GITHUB.POST_PUBLISH_STEP.DONE : GITHUB.POST_PUBLISH_STEP.FAILED}>
        <span>{isOpen ? t("pullRequestOpen", { number }) : t("pullRequestClosed", { number })}</span>
        <PostPublishLink href={url}>{t("openPullRequest")}</PostPublishLink>
      </PostPublishStep>
      <PostPublishStep label={t("checks")} state={publishChecksStep(checks)}>
        {checks.failed.length > 0 && <span>{t("checksFailed", { failed: checks.failed.length })}</span>}
        {checks.failed.map((check) => (
          <PostPublishLink href={check.url} key={check.url}>
            {check.name}
          </PostPublishLink>
        ))}
        {checks.pending > 0 && <span>{t("checksPending", { pending: checks.pending })}</span>}
        {checks.passed > 0 && <span>{t("checksPassed", { passed: checks.passed })}</span>}
      </PostPublishStep>
      <PostPublishStep label={t("merge")} state={isMerged ? GITHUB.POST_PUBLISH_STEP.DONE : GITHUB.POST_PUBLISH_STEP.WAITING}>
        <span>{isMerged ? t("merged") : t("notMerged")}</span>
      </PostPublishStep>
    </>
  )
}
