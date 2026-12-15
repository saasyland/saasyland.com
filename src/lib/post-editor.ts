import { mutationOptions, queryOptions } from "@tanstack/react-query"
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
} from "~/src/integrations/github-app/github-app.api"
import { type GitHubAppCredentials, githubAppCredentials } from "~/src/integrations/github-app/github-app.config"
import { GITHUB_PASSING_CONCLUSIONS, GITHUB_PULL_REQUEST_STATE } from "~/src/integrations/github-app/github-app.constants"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { loadNamespace } from "~/src/integrations/use-intl/i18n.messages"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import type { LocalizedText } from "~/src/modules/_core/utils/localized-text"
import { localeField, slugField } from "~/src/modules/_core/utils/zod-fields"

import { GITHUB_MAIN_BRANCH } from "~/src/data/github"

import { postMdxProblems } from "~/src/lib/blog-mdx"
import { changelogFilePath, postFilePath, postUrl } from "~/src/lib/post-mdx"
import { formatPostText } from "~/src/lib/post-text"

import type changelogMessages from "~/messages/en-US/post-editor.changelog.json"
import { APP_GITHUB_URL } from "~/src/presentation/branding"

export const POST_DRAFT_BRANCH_PREFIX = "blog/"

export const POST_FILE_MAX_LENGTH = 200_000

export const POST_SAVE = {
  CONFLICT: "conflict",
  INVALID: "invalid",
  SAVED: "saved",
  UNCONFIGURED: "unconfigured",
} as const

export const POST_PUBLISH = {
  CONFLICT: "conflict",
  INCOMPLETE: "incomplete",
  PUBLISHED: "published",
  UNCONFIGURED: "unconfigured",
} as const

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

const readPostFiles = async (credentials: GitHubAppCredentials, { ref, slug }: { readonly ref: string; readonly slug: string }) => {
  const entries = await Promise.all(
    I18N.SUPPORTED_LOCALES.map(
      async (locale) => [locale, await readRepositoryFile(credentials, { path: postFilePath({ locale, slug }), ref })] as const,
    ),
  )

  return Object.fromEntries(
    entries.filter((entry): entry is readonly [SupportedLocale, string] => entry[1] !== undefined),
  ) satisfies LocalizedText
}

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
  if (credentials === undefined) {
    return { configured: false } as const
  }
  const branch = draftBranch(slug)
  const [head, pullRequest, published] = await Promise.all([
    branchHead(credentials, branch),
    findPullRequest(credentials, branch),
    readPostFiles(credentials, { ref: GITHUB_MAIN_BRANCH, slug }),
  ])
  const files = head === undefined ? published : await readPostFiles(credentials, { ref: head, slug })

  return { configured: true, files, head, published, pullRequest } as const
}

export const getPostEditor = createServerFn({ method: "GET" })
  .middleware([authorized({ blog: ["read"] })])
  .validator((input: PostEditorInput) => slugInputSchema.parse(input))
  .handler(({ data }) => readPostEditor(data.slug))

export const postEditorQuery = (input: PostEditorInput) =>
  queryOptions({
    queryFn: ({ signal }) => getPostEditor({ data: input, signal }),
    queryKey: ["post-editor", "getPostEditor", input.slug],
  })

const isRefused = (error: unknown): boolean => error instanceof GitHubRequestError && error.status === HTTP_STATUS.UNPROCESSABLE_CONTENT

const savePost = async ({ files, head, slug }: zod.output<typeof saveInputSchema>) => {
  const credentials = githubAppCredentials()
  if (credentials === undefined) {
    return { outcome: POST_SAVE.UNCONFIGURED } as const
  }
  const entries = I18N.SUPPORTED_LOCALES.flatMap((locale) => {
    const source = files[locale]
    return source === undefined ? [] : [{ locale, source }]
  })
  const invalid = entries.filter(({ source }) => !isValidPostSource(source)).map(({ locale }) => locale)
  if (invalid.length > 0) {
    return { locales: invalid, outcome: POST_SAVE.INVALID } as const
  }
  const branch = draftBranch(slug)
  const current = await branchHead(credentials, branch)
  if (current !== head) {
    return { outcome: POST_SAVE.CONFLICT } as const
  }
  const sha = await commitFiles(credentials, {
    files: entries.map(({ locale, source }) => ({ content: source, path: postFilePath({ locale, slug }) })),
    message: `docs(blog): save the draft of ${slug}`,
    parent: current ?? (await mainHead(credentials)),
  })
  try {
    await (current === undefined ? createBranch(credentials, { branch, sha }) : moveBranch(credentials, { branch, sha }))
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
  isNew: boolean
  locale: SupportedLocale
  slug: string
  source: string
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

const openPullRequest = (
  credentials: GitHubAppCredentials,
  { existing, slug }: { readonly existing: GitHubPullRequest | undefined; readonly slug: string },
): Promise<GitHubPullRequest> => {
  if (existing?.state === GITHUB_PULL_REQUEST_STATE.OPEN) {
    return Promise.resolve(existing)
  }

  return createPullRequest(credentials, {
    body: `Publishes the blog post ${postUrl(slug)} from the admin editor, with its changelog entry in every language.`,
    branch: draftBranch(slug),
    title: `docs(blog): publish ${slug}`,
  })
}

const publish = async ({ head, slug }: zod.output<typeof publishInputSchema>) => {
  const credentials = githubAppCredentials()
  if (credentials === undefined) {
    return { outcome: POST_PUBLISH.UNCONFIGURED } as const
  }
  const branch = draftBranch(slug)
  if ((await branchHead(credentials, branch)) !== head) {
    return { outcome: POST_PUBLISH.CONFLICT } as const
  }
  const files = await readPostFiles(credentials, { ref: head, slug })
  const sources = I18N.SUPPORTED_LOCALES.flatMap((locale) => {
    const source = files[locale]
    return source === undefined ? [] : [{ locale, source }]
  })
  if (sources.length < I18N.SUPPORTED_LOCALES.length) {
    return { locales: I18N.SUPPORTED_LOCALES.filter((locale) => files[locale] === undefined), outcome: POST_PUBLISH.INCOMPLETE } as const
  }
  const [existing, published] = await Promise.all([
    findPullRequest(credentials, branch),
    readRepositoryFile(credentials, { path: postFilePath({ locale: I18N.DEFAULT_LOCALE, slug }), ref: GITHUB_MAIN_BRANCH }),
  ])
  const pullRequest = await openPullRequest(credentials, { existing, slug })
  const changelogPath = changelogFilePath({ locale: I18N.DEFAULT_LOCALE, number: pullRequest.number })
  if ((await readRepositoryFile(credentials, { path: changelogPath, ref: head })) !== undefined) {
    return { outcome: POST_PUBLISH.PUBLISHED, pullRequest } as const
  }
  const changelog = await Promise.all(
    sources.map(async ({ locale, source }) => ({
      content: await changelogEntry({ isNew: published === undefined, locale, slug, source }),
      path: changelogFilePath({ locale, number: pullRequest.number }),
    })),
  )
  const sha = await commitFiles(credentials, {
    files: changelog,
    message: `docs(changelog): add the entry for #${String(pullRequest.number)}`,
    parent: head,
  })
  await moveBranch(credentials, { branch, sha })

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

const readPublishStatus = async (slug: string) => {
  const credentials = githubAppCredentials()
  if (credentials === undefined) {
    return { pullRequest: credentials }
  }
  const pullRequest = await findPullRequest(credentials, draftBranch(slug))
  if (pullRequest === undefined) {
    return { pullRequest }
  }
  const runs = await checkRuns(credentials, pullRequest.head)
  const failed = runs.filter(({ conclusion }) => conclusion !== null && !GITHUB_PASSING_CONCLUSIONS.includes(conclusion))

  return {
    pullRequest: {
      ...pullRequest,
      checks: {
        failed: failed.map(({ html_url: url, name }) => ({ name, url })),
        passed: runs.filter(({ conclusion }) => conclusion !== null && GITHUB_PASSING_CONCLUSIONS.includes(conclusion)).length,
        pending: runs.filter(({ conclusion }) => conclusion === null).length,
      },
    },
  }
}

export const getPublishStatus = createServerFn({ method: "GET" })
  .middleware([authorized({ blog: ["read"] })])
  .validator((input: PostEditorInput) => slugInputSchema.parse(input))
  .handler(({ data }) => readPublishStatus(data.slug))

export const publishStatusQuery = (input: PostEditorInput) =>
  queryOptions({
    queryFn: ({ signal }) => getPublishStatus({ data: input, signal }),
    queryKey: ["post-editor", "getPublishStatus", input.slug],
  })

export type PostEditorData = Awaited<ReturnType<typeof readPostEditor>>

export type PublishStatus = Awaited<ReturnType<typeof readPublishStatus>>
