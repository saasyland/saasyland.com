import { type QueryClient, mutationOptions, queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { frontmatter } from "fumadocs-core/content/md/frontmatter"
import { createTranslator } from "use-intl"
import * as zod from "zod"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { blogSchema } from "~/src/integrations/fumadocs/fumadocs.schema"
import {
  type GitHubPullRequest,
  GitHubRequestError,
  branchHead,
  checkRuns,
  commitFiles,
  createBranch,
  createPullRequest,
  findPullRequest,
  mainHead,
  moveBranch,
  readRepositoryFile,
} from "~/src/integrations/github/github.api"
import { type GitHubAppCredentials, githubAppCredentials } from "~/src/integrations/github/github.config"
import {
  GITHUB_MAIN_BRANCH,
  GITHUB_PASSING_CONCLUSIONS,
  GITHUB_PULL_REQUEST_STATE,
  POST_PUBLISH,
  POST_PUBLISH_STEP,
  POST_SAVE,
  type PostPublishStep,
} from "~/src/integrations/github/github.constants"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { loadNamespace } from "~/src/integrations/use-intl/i18n.messages"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import type { LocalizedText } from "~/src/modules/_core/utils/localized-text"
import { localeField, slugField } from "~/src/modules/_core/utils/zod-fields"

import { postUrl } from "~/src/lib/blog-link"
import { postMdxProblems } from "~/src/lib/blog-mdx"
import { changelogFilePath, postFilePath } from "~/src/lib/post-mdx"
import { formatPostText } from "~/src/lib/post-text"

import type changelogMessages from "~/messages/en-US/post-editor.changelog.json"
import { APP_GITHUB_URL } from "~/src/presentation/branding"

const POST_DRAFT_BRANCH_PREFIX = "blog/"

const POST_FILE_MAX_LENGTH = 200_000

const CHANGELOG_NAMESPACE = "post-editor.changelog"

const CHANGELOG_BULLET = "- "

const MARKDOWN_SPECIAL = /[[\]<>{}*_\\`]/gu

const shaSchema = zod.string().regex(/^[\da-f]{40}$/u)

const slugInputSchema = zod.object({ slug: slugField })

const saveInputSchema = zod.object({
  files: zod.partialRecord(localeField, zod.string().min(1).max(POST_FILE_MAX_LENGTH)).refine((files) => Object.keys(files).length > 0),
  head: shaSchema.optional(),
  slug: slugField,
})

const publishInputSchema = zod.object({ head: shaSchema, slug: slugField })

export type PostEditorInput = zod.input<typeof slugInputSchema>

export type SavePostDraftInput = zod.input<typeof saveInputSchema>

export type PublishPostInput = zod.input<typeof publishInputSchema>

export const draftBranch = (slug: string): string => `${POST_DRAFT_BRANCH_PREFIX}${slug}`

export const branchUrl = (slug: string): string => `${APP_GITHUB_URL}/tree/${draftBranch(slug)}`

const readPostFiles = async ({
  credentials,
  ref,
  slug,
}: {
  readonly credentials: GitHubAppCredentials
  readonly ref: string
  readonly slug: string
}): Promise<LocalizedText> => {
  const entries = await Promise.all(
    I18N.SUPPORTED_LOCALES.map(async (locale) => {
      const source = await readRepositoryFile({ credentials, path: postFilePath({ locale, slug }), ref })

      return typeof source === "string" ? [[locale, source] as const] : []
    }),
  )

  return Object.fromEntries(entries.flat())
}

const sourcesOf = (files: LocalizedText) =>
  I18N.SUPPORTED_LOCALES.flatMap((locale) => {
    const source = files[locale] ?? ""

    return source === "" ? [] : [{ locale, source }]
  })

export const isValidPostSource = (source: string): boolean => {
  try {
    const { content, data } = frontmatter(source)

    return blogSchema.safeParse(data).success && postMdxProblems(content).length === 0
  } catch {
    return false
  }
}

const readPostEditor = async (slug: string) => {
  const credentials = githubAppCredentials()
  if (!credentials) {
    return { configured: false } as const
  }

  const branch = draftBranch(slug)
  const [head, pullRequest, published] = await Promise.all([
    branchHead({ branch, credentials }),
    findPullRequest({ branch, credentials }),
    readPostFiles({ credentials, ref: GITHUB_MAIN_BRANCH, slug }),
  ])
  const files = typeof head === "string" ? await readPostFiles({ credentials, ref: head, slug }) : published

  return { configured: true, files, head, published, pullRequest } as const
}

export const getPostEditor = createServerFn({ method: "GET" })
  .middleware([authorized({ blog: ["read"] })])
  .validator((input: PostEditorInput) => slugInputSchema.parse(input))
  .handler(({ data }) => readPostEditor(data.slug))

export const postEditorQuery = (input: PostEditorInput) =>
  queryOptions({
    queryFn: () => getPostEditor({ data: input }),
    queryKey: ["post-editor", "getPostEditor", input.slug],
  })

const isRefused = (error: unknown): boolean => error instanceof GitHubRequestError && error.status === HTTP_STATUS.UNPROCESSABLE_CONTENT

const savePost = async ({ files, head, slug }: zod.output<typeof saveInputSchema>) => {
  const credentials = githubAppCredentials()
  if (!credentials) {
    return { outcome: POST_SAVE.UNCONFIGURED } as const
  }

  const entries = sourcesOf(files)

  const invalid = entries.filter(({ source }) => !isValidPostSource(source)).map(({ locale }) => locale)
  if (invalid.length > 0) {
    return { locales: invalid, outcome: POST_SAVE.INVALID } as const
  }

  const branch = draftBranch(slug)

  const current = await branchHead({ branch, credentials })
  if (current !== head) {
    return { outcome: POST_SAVE.CONFLICT } as const
  }

  const sha = await commitFiles({
    credentials,
    files: entries.map(({ locale, source }) => ({ content: source, path: postFilePath({ locale, slug }) })),
    message: `docs(blog): save the draft of ${slug}`,
    parent: current ?? (await mainHead(credentials)),
  })
  const placeBranch = typeof current === "string" ? moveBranch : createBranch
  try {
    await placeBranch({ branch, credentials, sha })
  } catch (error) {
    if (isRefused(error)) {
      return { outcome: POST_SAVE.CONFLICT } as const
    }

    throw error
  }

  return { head: sha, outcome: POST_SAVE.SAVED } as const
}

export const savePostDraft = createServerFn({ method: "POST" })
  .middleware([authorized({ blog: ["update"] })])
  .validator((input: SavePostDraftInput) => saveInputSchema.parse(input))
  .handler(({ data }) => savePost(data))

export const savePostDraftMutation = mutationOptions({
  mutationFn: (data: SavePostDraftInput) => savePostDraft({ data }),
  mutationKey: ["post-editor", "savePostDraft"],
})

const changelogEntry = async ({
  isNew,
  locale,
  slug,
  source,
}: {
  readonly isNew: boolean
  readonly locale: SupportedLocale
  readonly slug: string
  readonly source: string
}) => {
  const messages = await loadNamespace<typeof changelogMessages>({ locale, namespace: CHANGELOG_NAMESPACE })
  const t = createTranslator({ locale, messages })
  const title = formatPostText({ locale, text: blogSchema.parse(frontmatter(source).data).title }).replaceAll(
    MARKDOWN_SPECIAL,
    String.raw`\$&`,
  )

  const entry = t.markup(isNew ? "added" : "changed", { link: (text) => `[${text}](${postUrl(slug)})`, title })

  return `${CHANGELOG_BULLET}${entry}\n`
}

const openPullRequest = ({
  credentials,
  slug,
}: {
  readonly credentials: GitHubAppCredentials
  readonly slug: string
}): Promise<GitHubPullRequest> =>
  createPullRequest({
    body: `Publishes the blog post ${postUrl(slug)} from the admin editor, with its changelog entry in every language.`,
    branch: draftBranch(slug),
    credentials,
    title: `docs(blog): publish ${slug}`,
  })

const publish = async ({ head, slug }: zod.output<typeof publishInputSchema>) => {
  const credentials = githubAppCredentials()
  if (!credentials) {
    return { outcome: POST_PUBLISH.UNCONFIGURED } as const
  }

  const branch = draftBranch(slug)
  if ((await branchHead({ branch, credentials })) !== head) {
    return { outcome: POST_PUBLISH.CONFLICT } as const
  }

  const files = await readPostFiles({ credentials, ref: head, slug })

  const missing = I18N.SUPPORTED_LOCALES.filter((locale) => (files[locale] ?? "") === "")
  if (missing.length > 0) {
    return { locales: missing, outcome: POST_PUBLISH.INCOMPLETE } as const
  }

  const [existing, published] = await Promise.all([
    findPullRequest({ branch, credentials }),
    readRepositoryFile({ credentials, path: postFilePath({ locale: I18N.DEFAULT_LOCALE, slug }), ref: GITHUB_MAIN_BRANCH }),
  ])
  const pullRequest = existing?.state === GITHUB_PULL_REQUEST_STATE.OPEN ? existing : await openPullRequest({ credentials, slug })

  const changelogPath = changelogFilePath({ locale: I18N.DEFAULT_LOCALE, number: pullRequest.number })

  const written = await readRepositoryFile({ credentials, path: changelogPath, ref: head })
  if (typeof written === "string") {
    return { outcome: POST_PUBLISH.PUBLISHED, pullRequest } as const
  }

  const changelog = await Promise.all(
    sourcesOf(files).map(async ({ locale, source }) => ({
      content: await changelogEntry({ isNew: typeof published !== "string", locale, slug, source }),
      path: changelogFilePath({ locale, number: pullRequest.number }),
    })),
  )
  const sha = await commitFiles({
    credentials,
    files: changelog,
    message: `docs(changelog): add the entry for #${String(pullRequest.number)}`,
    parent: head,
  })
  await moveBranch({ branch, credentials, sha })

  return { outcome: POST_PUBLISH.PUBLISHED, pullRequest: { ...pullRequest, head: sha } } as const
}

export const publishPost = createServerFn({ method: "POST" })
  .middleware([authorized({ blog: ["publish"] })])
  .validator((input: PublishPostInput) => publishInputSchema.parse(input))
  .handler(({ data }) => publish(data))

export const publishPostMutation = mutationOptions({
  mutationFn: (data: PublishPostInput) => publishPost({ data }),
  mutationKey: ["post-editor", "publishPost"],
})

const readPublishPullRequest = async ({ credentials, slug }: PostEditorInput & { readonly credentials: GitHubAppCredentials }) => {
  const pullRequest = await findPullRequest({ branch: draftBranch(slug), credentials })
  if (!pullRequest) {
    return pullRequest
  }

  const runs = await checkRuns({ credentials, sha: pullRequest.head })
  const failed = runs.filter(({ conclusion }) => conclusion !== null && !GITHUB_PASSING_CONCLUSIONS.includes(conclusion))

  return {
    ...pullRequest,
    checks: {
      failed: failed.map(({ html_url: url, name }) => ({ name, url })),
      passed: runs.filter(({ conclusion }) => conclusion !== null && GITHUB_PASSING_CONCLUSIONS.includes(conclusion)).length,
      pending: runs.filter(({ conclusion }) => conclusion === null).length,
    },
  }
}

const readPublishStatus = async (slug: string) => {
  const credentials = githubAppCredentials()

  return { pullRequest: credentials && (await readPublishPullRequest({ credentials, slug })) }
}

export const getPublishStatus = createServerFn({ method: "GET" })
  .middleware([authorized({ blog: ["read"] })])
  .validator((input: PostEditorInput) => slugInputSchema.parse(input))
  .handler(({ data }) => readPublishStatus(data.slug))

export const publishStatusQuery = (input: PostEditorInput) =>
  queryOptions({
    queryFn: () => getPublishStatus({ data: input }),
    queryKey: ["post-editor", "getPublishStatus", input.slug],
  })

export const refreshPost = ({ queryClient, slug }: PostEditorInput & { readonly queryClient: QueryClient }) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: postEditorQuery({ slug }).queryKey }),
    queryClient.invalidateQueries({ queryKey: publishStatusQuery({ slug }).queryKey }),
  ])

export type PostEditorData = Awaited<ReturnType<typeof readPostEditor>>

export type EditablePost = Extract<PostEditorData, { configured: true }>

export type PublishStatus = Awaited<ReturnType<typeof readPublishStatus>>

export type PublishPullRequest = NonNullable<PublishStatus["pullRequest"]>

export const publishChecksStep = ({ failed, pending }: PublishPullRequest["checks"]): PostPublishStep => {
  if (failed.length > 0) {
    return POST_PUBLISH_STEP.FAILED
  }

  return pending > 0 ? POST_PUBLISH_STEP.RUNNING : POST_PUBLISH_STEP.DONE
}
