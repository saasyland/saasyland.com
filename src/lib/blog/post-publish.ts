import type { QueryClient } from "@tanstack/react-query"

import { GITHUB } from "~/src/integrations/github/github.constants"
import type { Github } from "~/src/integrations/github/github.types"

import type { Blog } from "~/src/modules/_core/types/blog"

import { postEditorQuery, publishStatusQuery } from "~/src/lib/blog/post-editor"

export const refreshPost = ({ queryClient, slug }: Blog["postSlug"] & { readonly queryClient: QueryClient }) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: postEditorQuery({ slug }).queryKey }),
    queryClient.invalidateQueries({ queryKey: publishStatusQuery({ slug }).queryKey }),
  ])

export const publishChecksStep = ({ failed, pending }: Blog["publishPullRequest"]["checks"]): Github["postPublishStep"] => {
  const [failedCheck] = failed

  if (failedCheck) {
    return GITHUB.POST_PUBLISH_STEP.FAILED
  }

  return pending > 0 ? GITHUB.POST_PUBLISH_STEP.RUNNING : GITHUB.POST_PUBLISH_STEP.DONE
}
