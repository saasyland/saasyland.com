import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it } from "vite-plus/test"

import { GITHUB } from "~/src/integrations/github/github.constants"

import { postEditorQuery, publishStatusQuery } from "~/src/lib/blog/post-editor"
import { publishChecksStep, refreshPost } from "~/src/lib/blog/post-publish"

import { APP_GITHUB_URL } from "~/src/presentation/branding"

const SLUG = "notes"
const OTHER_SLUG = "release"

const keysOf = (slug: string) => [postEditorQuery({ slug }).queryKey, publishStatusQuery({ slug }).queryKey]

describe(refreshPost, () => {
  it("reads the post and its publish status again, and no other post", async () => {
    const queryClient = new QueryClient()
    for (const queryKey of [...keysOf(SLUG), ...keysOf(OTHER_SLUG)]) {
      queryClient.setQueryData<object>(queryKey, {})
    }

    await refreshPost({ queryClient, slug: SLUG })

    const isInvalidated = (slug: string) => keysOf(slug).map((queryKey) => queryClient.getQueryState(queryKey)?.isInvalidated)

    expect(isInvalidated(SLUG)).toStrictEqual([true, true])
    expect(isInvalidated(OTHER_SLUG)).toStrictEqual([false, false])
  })
})

describe(publishChecksStep, () => {
  const FAILED_CHECK = { name: "e2e", url: `${APP_GITHUB_URL}/runs/e2e` }

  it.each([
    [GITHUB.POST_PUBLISH_STEP.FAILED, { failed: [FAILED_CHECK], passed: 3, pending: 2 }],
    [GITHUB.POST_PUBLISH_STEP.RUNNING, { failed: [], passed: 3, pending: 2 }],
    [GITHUB.POST_PUBLISH_STEP.DONE, { failed: [], passed: 3, pending: 0 }],
  ])("shows the checks as %s", (step, checks) => {
    expect(publishChecksStep(checks)).toBe(step)
  })
})
