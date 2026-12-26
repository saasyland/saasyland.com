import type { QueryClient } from "@tanstack/react-query"

import { POST_PUBLISH_STEP, type PostPublishStep } from "~/src/integrations/github/github.constants"

import type { READ_OUTCOME } from "~/src/modules/_core/constants/outcome"

import {
  type PostEditorData,
  type PostEditorInput,
  type PublishStatus,
  postEditorQuery,
  publishStatusQuery,
} from "~/src/lib/blog/post-editor"

export type EditablePost = Extract<PostEditorData, { outcome: typeof READ_OUTCOME.READY }>

export type PublishPullRequest = NonNullable<PublishStatus["pullRequest"]>

export const refreshPost = ({ queryClient, slug }: PostEditorInput & { readonly queryClient: QueryClient }) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: postEditorQuery({ slug }).queryKey }),
    queryClient.invalidateQueries({ queryKey: publishStatusQuery({ slug }).queryKey }),
  ])

export const publishChecksStep = ({ failed, pending }: PublishPullRequest["checks"]): PostPublishStep => {
  const [failedCheck] = failed

  if (failedCheck) {
    return POST_PUBLISH_STEP.FAILED
  }

  return pending > 0 ? POST_PUBLISH_STEP.RUNNING : POST_PUBLISH_STEP.DONE
}
