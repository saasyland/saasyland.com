import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { POST_PUBLISH_STEP } from "~/src/integrations/github/github.constants"

import { PostPublishStep } from "~/src/presentation/components/custom/admin/blog/post-publish-step"

export const PostPublishWaiting = ({ isLoading }: { readonly isLoading: boolean }): JSX.Element => {
  const t = useTranslations("pages.admin.blog.editor.status")

  return (
    <PostPublishStep label={t("pullRequest")} state={POST_PUBLISH_STEP.WAITING}>
      <span>{isLoading ? t("loading") : t("pullRequestNone")}</span>
    </PostPublishStep>
  )
}
