import type * as zod from "zod"

import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import type { BLOG } from "~/src/modules/_core/constants/blog"
import type { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import type { LocalizedText } from "~/src/modules/_core/types/localized-text"
import type { blogZodSchemas } from "~/src/modules/_core/zod/blog"

import type { usePostEditorForm } from "~/src/hooks/admin/use-post-editor-form"

import type { getPostEditor, getPublishStatus } from "~/src/lib/blog/post-editor"

export interface Blog {
  author: (typeof BLOG.AUTHOR)[keyof typeof BLOG.AUTHOR]
  authorDetails: {
    readonly image: string
    readonly name: string
    readonly profiles: readonly { readonly network: string; readonly url: string }[]
  }
  authorProfile: (typeof BLOG.AUTHOR_PROFILE)[keyof typeof BLOG.AUTHOR_PROFILE]
  comparedPost: {
    readonly group: (typeof BLOG.COMPARISON_GROUP)[keyof typeof BLOG.COMPARISON_GROUP]
    readonly title: string
    readonly url: string
  }
  editablePost: Extract<Awaited<ReturnType<typeof getPostEditor>>, { outcome: typeof READ_OUTCOME.READY }>
  landingNotes: {
    readonly latest: Fumadocs["blogPostSummary"][]
    readonly lead: Fumadocs["blogPostCard"] | undefined
  }
  postEditor: Awaited<ReturnType<typeof getPostEditor>>
  postEditorForm: ReturnType<typeof usePostEditorForm>
  postForm: zod.input<typeof blogZodSchemas.postForm>
  postRow: {
    readonly date: Date
    readonly id: string
    readonly locales: readonly I18n["locale"][]
    readonly title: LocalizedText["localizedText"]
    readonly updated: Date | undefined
  }
  postSlug: zod.input<typeof blogZodSchemas.postSlug>
  postText: (typeof BLOG.POST_TEXTS)[number]
  publishPost: zod.input<typeof blogZodSchemas.publishPost>
  publishPullRequest: NonNullable<Awaited<ReturnType<typeof getPublishStatus>>["pullRequest"]>
  publishStatus: Awaited<ReturnType<typeof getPublishStatus>>
  savePostDraft: zod.input<typeof blogZodSchemas.savePostDraft>
  sort: (typeof BLOG.SORTS)[number]
  tag: (typeof BLOG.TAGS)[number]
}
