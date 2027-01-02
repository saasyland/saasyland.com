import { mutationOptions, queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { frontmatter } from "fumadocs-core/content/md/frontmatter"
import type * as zod from "zod"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { postMdxProblems } from "~/src/integrations/fumadocs/fumadocs.blog-mdx"
import { fumadocsZodSchemas } from "~/src/integrations/fumadocs/fumadocs.zod"
import {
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
import { githubAppCredentials } from "~/src/integrations/github/github.config"
import { GITHUB } from "~/src/integrations/github/github.constants"
import type { Github } from "~/src/integrations/github/github.types"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { loadTranslator } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { BLOG } from "~/src/modules/_core/constants/blog"
import { HTTP } from "~/src/modules/_core/constants/http"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import type { Blog } from "~/src/modules/_core/types/blog"
import type { LocalizedText } from "~/src/modules/_core/types/localized-text"
import { blogZodSchemas } from "~/src/modules/_core/zod/blog"

import { postUrl } from "~/src/lib/blog/blog-link"
import { changelogFilePath, postFilePath } from "~/src/lib/blog/post-mdx"
import { formatPostText } from "~/src/lib/blog/post-text"
import { attempt, attemptExpected } from "~/src/lib/errors/result"

import { APP_GITHUB_URL } from "~/src/presentation/branding"

const POST_DRAFT_BRANCH_PREFIX = "blog/"

const PASSING_CONCLUSIONS = new Set<string>(GITHUB.CHECK.PASSING_CONCLUSIONS)

const CHANGELOG_BULLET = "- "

const MARKDOWN_SPECIAL = /[[\]<>{}*_\\`]/gu

export const draftBranch = (slug: string): string => `${POST_DRAFT_BRANCH_PREFIX}${slug}`

export const branchUrl = (slug: string): string => `${APP_GITHUB_URL}/tree/${draftBranch(slug)}`

const readPostFiles = async ({
  credentials,
  ref,
  slug,
}: {
  readonly credentials: Github["appCredentials"]
  readonly ref: string
  readonly slug: string
}) => {
  const entries = await Promise.all(
    I18N.SUPPORTED_LOCALES.map(async (locale) => {
      const source = await readRepositoryFile({ credentials, path: postFilePath({ locale, slug }), ref })

      return typeof source === "string" ? [[locale, source] as const] : []
    }),
  )

  return Object.fromEntries(entries.flat()) satisfies LocalizedText["localizedText"]
}

const sourcesOf = (files: LocalizedText["localizedText"]) =>
  I18N.SUPPORTED_LOCALES.flatMap((locale) => {
    const source = files[locale]

    return typeof source === "string" ? [{ locale, source }] : []
  })

export const isValidPostSource = (source: string): boolean => {
  const post = attempt(() => frontmatter(source))

  return post.ok && fumadocsZodSchemas.blog.safeParse(post.value.data).success && postMdxProblems(post.value.content).length === 0
}

const readPostEditor = async (slug: string) => {
  const credentials = githubAppCredentials()
  if (credentials) {
    const branch = draftBranch(slug)
    const [head, pullRequest, published] = await Promise.all([
      branchHead({ branch, credentials }),
      findPullRequest({ branch, credentials }),
      readPostFiles({ credentials, ref: GITHUB.MAIN_BRANCH, slug }),
    ])
    const files = typeof head === "string" ? await readPostFiles({ credentials, ref: head, slug }) : published

    return { files, head, outcome: READ_OUTCOME.READY, published, pullRequest } as const
  }

  return { outcome: READ_OUTCOME.UNCONFIGURED } as const
}

export const getPostEditor = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ blog: ["read"] })])
  .validator((input: Blog["postSlug"]) => blogZodSchemas.postSlug.parse(input))
  .handler(({ data }) => readPostEditor(data.slug))

export const postEditorQuery = ({ slug }: Blog["postSlug"]) =>
  queryOptions({
    queryFn: () => getPostEditor({ data: { slug } }),
    queryKey: [...BLOG.QUERY_KEYS.POST_EDITOR, slug],
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  })

const isRefused = (error: Error): boolean => error instanceof GitHubRequestError && error.status === HTTP.STATUS.UNPROCESSABLE_CONTENT

const savePost = async ({ files, head, slug }: zod.output<typeof blogZodSchemas.savePostDraft>) => {
  const credentials = githubAppCredentials()
  if (!credentials) {
    return { outcome: GITHUB.POST_SAVE.UNCONFIGURED } as const
  }

  const entries = sourcesOf(files)

  const invalid = entries.filter(({ source }) => !isValidPostSource(source))

  const [invalidEntry] = invalid
  if (invalidEntry) {
    return { locales: invalid.map(({ locale }) => locale), outcome: GITHUB.POST_SAVE.INVALID } as const
  }

  const branch = draftBranch(slug)

  const current = await branchHead({ branch, credentials })
  if (current !== head) {
    return { outcome: GITHUB.POST_SAVE.CONFLICT } as const
  }

  const sha = await commitFiles({
    credentials,
    files: entries.map(({ locale, source }) => ({ content: source, path: postFilePath({ locale, slug }) })),
    message: `docs(blog): save the draft of ${slug}`,
    parent: current ?? (await mainHead(credentials)),
  })
  const placeBranch = typeof current === "string" ? moveBranch : createBranch

  const placed = await attemptExpected({
    expected: [{ matches: isRefused, reason: GITHUB.POST_SAVE.CONFLICT }],
    run: () => placeBranch({ branch, credentials, sha }),
  })

  if (placed.ok) {
    return { head: sha, outcome: GITHUB.POST_SAVE.SAVED } as const
  }

  return { outcome: placed.reason } as const
}

export const savePostDraft = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ blog: ["update"] })])
  .validator((input: Blog["savePostDraft"]) => blogZodSchemas.savePostDraft.parse(input))
  .handler(({ data }) => savePost(data))

export const savePostDraftMutation = mutationOptions({
  mutationFn: (data: Blog["savePostDraft"]) => savePostDraft({ data }),
  mutationKey: BLOG.MUTATION_KEYS.SAVE_DRAFT,
})

const changelogEntry = async ({
  isNew,
  locale,
  slug,
  source,
}: {
  readonly isNew: boolean
  readonly locale: I18n["locale"]
  readonly slug: string
  readonly source: string
}) => {
  const t = await loadTranslator({ locale, namespace: NAMESPACES.POST_EDITOR.CHANGELOG })
  const title = formatPostText({ locale, text: fumadocsZodSchemas.blog.parse(frontmatter(source).data).title }).replaceAll(
    MARKDOWN_SPECIAL,
    String.raw`\$&`,
  )

  const link = (text: string): string => `[${text}](${postUrl(slug)})`
  const entry = isNew ? t.markup("added", { link, title }) : t.markup("changed", { link, title })

  return `${CHANGELOG_BULLET}${entry}\n`
}

const openPullRequest = async ({
  credentials,
  existing,
  slug,
}: {
  readonly credentials: Github["appCredentials"]
  readonly existing: Github["pullRequest"] | undefined
  readonly slug: string
}): Promise<Github["pullRequest"]> => {
  if (existing?.state === GITHUB.PULL_REQUEST.STATE.OPEN) {
    return existing
  }

  return createPullRequest({
    body: `Publishes the blog post ${postUrl(slug)} from the admin editor, with its changelog entry in every language.`,
    branch: draftBranch(slug),
    credentials,
    title: `docs(blog): publish ${slug}`,
  })
}

const publish = async ({ head, slug }: zod.output<typeof blogZodSchemas.publishPost>) => {
  const credentials = githubAppCredentials()
  if (!credentials) {
    return { outcome: GITHUB.POST_PUBLISH.UNCONFIGURED } as const
  }

  const branch = draftBranch(slug)
  if ((await branchHead({ branch, credentials })) !== head) {
    return { outcome: GITHUB.POST_PUBLISH.CONFLICT } as const
  }

  const files = await readPostFiles({ credentials, ref: head, slug })
  const sources = sourcesOf(files)

  if (sources.length < I18N.SUPPORTED_LOCALES.length) {
    return {
      locales: I18N.SUPPORTED_LOCALES.filter((locale) => !Object.hasOwn(files, locale)),
      outcome: GITHUB.POST_PUBLISH.INCOMPLETE,
    } as const
  }

  const [existing, published] = await Promise.all([
    findPullRequest({ branch, credentials }),
    readRepositoryFile({ credentials, path: postFilePath({ locale: I18N.DEFAULT_LOCALE, slug }), ref: GITHUB.MAIN_BRANCH }),
  ])
  const pullRequest = await openPullRequest({ credentials, existing, slug })

  const changelogPath = changelogFilePath({ locale: I18N.DEFAULT_LOCALE, number: pullRequest.number })
  if (typeof (await readRepositoryFile({ credentials, path: changelogPath, ref: head })) === "string") {
    return { outcome: GITHUB.POST_PUBLISH.PUBLISHED, pullRequest } as const
  }

  const changelog = await Promise.all(
    sources.map(async ({ locale, source }) => ({
      content: await changelogEntry({ isNew: typeof published !== "string", locale, slug, source }),
      path: changelogFilePath({ locale, number: pullRequest.number }),
    })),
  )
  const sha = await commitFiles({
    credentials,
    files: changelog,
    message: `docs(changelog): add the entry for #${pullRequest.number}`,
    parent: head,
  })
  await moveBranch({ branch, credentials, sha })

  return { outcome: GITHUB.POST_PUBLISH.PUBLISHED, pullRequest: { ...pullRequest, head: sha } } as const
}

export const publishPost = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ blog: ["publish"] })])
  .validator((input: Blog["publishPost"]) => blogZodSchemas.publishPost.parse(input))
  .handler(({ data }) => publish(data))

export const publishPostMutation = mutationOptions({
  mutationFn: (data: Blog["publishPost"]) => publishPost({ data }),
  mutationKey: BLOG.MUTATION_KEYS.PUBLISH_POST,
})

const readPublishStatus = async (slug: string) => {
  const credentials = githubAppCredentials()

  const pullRequest = credentials && (await findPullRequest({ branch: draftBranch(slug), credentials }))
  if (credentials && pullRequest) {
    const runs = await checkRuns({ credentials, sha: pullRequest.head })
    const finished = runs.flatMap(({ conclusion, html_url: url, name }) => (conclusion ? [{ conclusion, name, url }] : []))
    const failed = finished.filter(({ conclusion }) => !PASSING_CONCLUSIONS.has(conclusion))

    return {
      pullRequest: {
        ...pullRequest,
        checks: {
          failed: failed.map(({ name, url }) => ({ name, url })),
          passed: finished.length - failed.length,
          pending: runs.length - finished.length,
        },
      },
    }
  }

  return {}
}

export const getPublishStatus = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ blog: ["read"] })])
  .validator((input: Blog["postSlug"]) => blogZodSchemas.postSlug.parse(input))
  .handler(({ data }) => readPublishStatus(data.slug))

export const publishStatusQuery = ({ slug }: Blog["postSlug"]) =>
  queryOptions({
    queryFn: () => getPublishStatus({ data: { slug } }),
    queryKey: [...BLOG.QUERY_KEYS.PUBLISH_STATUS, slug],
  })
