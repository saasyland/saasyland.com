import { env } from "cloudflare:workers"

import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { installGitHubAppSecrets, removeGitHubAppSecrets } from "~/src/platform/testing/lib/github-app"
import { executeMutation, executeQuery } from "~/src/platform/testing/lib/query"
import {
  failNextGitHubBranchMove,
  gitHubBranches,
  gitHubCommit,
  gitHubFilesAt,
  gitHubPullRequests,
  mergeGitHubPullRequest,
  seedGitHubFiles,
  setGitHubCheckRuns,
} from "~/src/platform/testing/mocks/github"
import { takeProviderRefusals } from "~/src/platform/testing/mocks/providers"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { auth } from "~/src/integrations/better-auth/auth.server"
import {
  GITHUB_CHECK_CONCLUSION,
  GITHUB_MAIN_BRANCH,
  POST_PUBLISH,
  POST_PUBLISH_STEP,
  POST_SAVE,
} from "~/src/integrations/github/github.constants"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"

import { BLOG_AUTHOR } from "~/src/data/blog"

import {
  draftBranch,
  isValidPostSource,
  postEditorQuery,
  publishChecksStep,
  publishPostMutation,
  publishStatusQuery,
  savePostDraftMutation,
} from "~/src/lib/post-editor"
import { postFilePath } from "~/src/lib/post-mdx"

import { APP_GITHUB_URL } from "~/src/presentation/branding"

const SLUG = "editor-notes"

const post = ({ body = "The post's first paragraph.\n", title }: { readonly body?: string; readonly title: string }): string =>
  `---\ntitle: "${title}"\nauthor: ${BLOG_AUTHOR.PIOTR_BOROWIECKI}\ndate: 2026-12-05\n---\n\n${body}`

const allLocales = (title: string): Partial<Record<SupportedLocale, string>> =>
  Object.fromEntries(I18N.SUPPORTED_LOCALES.map((locale) => [locale, post({ title: `${title} (${locale})` })]))

const filesOf = (sources: Partial<Record<SupportedLocale, string>>): Record<string, string> =>
  Object.fromEntries(
    Object.entries(sources).map(([locale, source]) => [
      postFilePath({ locale: I18N.SUPPORTED_LOCALES.find((candidate) => candidate === locale) ?? I18N.DEFAULT_LOCALE, slug: SLUG }),
      source,
    ]),
  )

const signInAs = (role: string): void => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture({ role }))
}

const save = ({ files, head }: { readonly files: Partial<Record<SupportedLocale, string>>; readonly head?: string }) =>
  executeMutation({ options: savePostDraftMutation, variables: { files, slug: SLUG, ...(head !== undefined && { head }) } })

beforeEach(() => {
  installGitHubAppSecrets()
  signInAs(ROLE_CODES.ADMIN)
})

afterEach(() => {
  removeGitHubAppSecrets()
  vi.restoreAllMocks()
})

describe("isValidPostSource", () => {
  it("accepts a post whose frontmatter and MDX are valid", () => {
    expect(isValidPostSource(post({ title: "Valid" }))).toBe(true)
  })

  it("refuses a post without a title, broken YAML or MDX that does not parse", () => {
    expect(isValidPostSource(post({ title: "" }).replace('title: ""\n', ""))).toBe(false)
    expect(isValidPostSource("---\ntitle: [unclosed\n---\n\nText\n")).toBe(false)
    expect(isValidPostSource(post({ body: "<Callout>\nnever closed\n", title: "Broken" }))).toBe(false)
  })

  it("refuses a post whose MDX runs code, imports a module or uses a component posts may not use", () => {
    expect(isValidPostSource(post({ body: 'import { env } from "cloudflare:workers"\n', title: "Import" }))).toBe(false)
    expect(isValidPostSource(post({ body: "Hello {globalThis.location.href}.\n", title: "Expression" }))).toBe(false)
    expect(isValidPostSource(post({ body: '<Callout title={fetch("https://example.test")} />\n', title: "Attribute" }))).toBe(false)
    expect(isValidPostSource(post({ body: "<script>alert(1)</script>\n", title: "Element" }))).toBe(false)
  })
})

describe("getPostEditor", () => {
  it("says the editor is not configured while the GitHub App secrets are missing", async () => {
    Reflect.set(env, "GITHUB_APP_ID", "")

    await expect(executeQuery(postEditorQuery({ slug: SLUG }))).resolves.toStrictEqual({ configured: false })
  })

  it("starts a new post with no file, no draft and no pull request", async () => {
    await expect(executeQuery(postEditorQuery({ slug: SLUG }))).resolves.toStrictEqual({
      configured: true,
      files: {},
      head: undefined,
      published: {},
      pullRequest: undefined,
    })
  })

  it("reads the published files from main and the draft from its branch", async () => {
    seedGitHubFiles({ files: filesOf({ "de-DE": post({ title: "Veröffentlicht" }), "en-US": post({ title: "Published" }) }) })
    const head = seedGitHubFiles({ branch: draftBranch(SLUG), files: filesOf({ "en-US": post({ title: "Draft" }) }) })

    await expect(executeQuery(postEditorQuery({ slug: SLUG }))).resolves.toStrictEqual({
      configured: true,
      files: { "de-DE": post({ title: "Veröffentlicht" }), "en-US": post({ title: "Draft" }) },
      head,
      published: { "de-DE": post({ title: "Veröffentlicht" }), "en-US": post({ title: "Published" }) },
      pullRequest: undefined,
    })
  })

  it("opens to an editor, whose role holds the blog statements", async () => {
    signInAs(ROLE_CODES.EDITOR)

    await expect(executeQuery(postEditorQuery({ slug: SLUG }))).resolves.toMatchObject({ configured: true })
  })

  it("refuses a customer the editor, saving, publishing and the publishing status", async () => {
    signInAs(ROLE_CODES.CUSTOMER)

    await expect(executeQuery(postEditorQuery({ slug: SLUG }))).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN })
    await expect(save({ files: { "en-US": post({ title: "Customer" }) } })).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN })
    await expect(executeMutation({ options: publishPostMutation, variables: { head: "0".repeat(40), slug: SLUG } })).rejects.toMatchObject({
      code: ERROR_CODES.FORBIDDEN,
    })
    await expect(executeQuery(publishStatusQuery({ slug: SLUG }))).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN })
  })
})

describe("savePostDraft", () => {
  it("commits the changed files to a new branch for the post, starting from main", async () => {
    const saved = await save({ files: { "en-US": post({ title: "First draft" }) } })

    expect(saved).toStrictEqual({ head: gitHubBranches().get(draftBranch(SLUG)), outcome: POST_SAVE.SAVED })
    const draft = gitHubFilesAt(draftBranch(SLUG))
    expect(draft?.get(postFilePath({ locale: "en-US", slug: SLUG }))).toBe(post({ title: "First draft" }))
    const head = gitHubBranches().get(draftBranch(SLUG)) ?? ""
    expect(gitHubCommit(head)).toMatchObject({
      message: `docs(blog): save the draft of ${SLUG}`,
      parent: gitHubBranches().get(GITHUB_MAIN_BRANCH),
    })
  })

  it("adds a commit on top of the branch head it was given and refuses a head that moved since", async () => {
    const first = await save({ files: { "en-US": post({ title: "First draft" }) } })
    const head = first.outcome === POST_SAVE.SAVED ? first.head : ""

    const second = await save({ files: { "de-DE": post({ title: "Erster Entwurf" }) }, head })

    expect(second.outcome).toBe(POST_SAVE.SAVED)
    expect(gitHubFilesAt(draftBranch(SLUG))?.size).toBe(2)
    await expect(save({ files: { "en-US": post({ title: "Stale" }) }, head })).resolves.toStrictEqual({ outcome: POST_SAVE.CONFLICT })
    await expect(save({ files: { "en-US": post({ title: "No head" }) } })).resolves.toStrictEqual({ outcome: POST_SAVE.CONFLICT })
  })

  it("names the languages whose file is not a valid post and commits nothing", async () => {
    await expect(
      save({
        files: {
          "de-DE": post({ body: "export const leak = 1\n", title: "Code" }),
          "en-US": post({ title: "Fine" }),
          "pl-PL": "---\ndate: 2026-12-05\n---\n\nBez tytułu\n",
        },
      }),
    ).resolves.toStrictEqual({
      locales: ["de-DE", "pl-PL"],
      outcome: POST_SAVE.INVALID,
    })
    expect(gitHubBranches().has(draftBranch(SLUG))).toBe(false)
  })

  it("reports a conflict when GitHub refuses to move the branch, and fails on any other error", async () => {
    const first = await save({ files: { "en-US": post({ title: "First draft" }) } })
    const head = first.outcome === POST_SAVE.SAVED ? first.head : ""

    failNextGitHubBranchMove(HTTP_STATUS.UNPROCESSABLE_CONTENT)
    await expect(save({ files: { "en-US": post({ title: "Raced" }) }, head })).resolves.toStrictEqual({ outcome: POST_SAVE.CONFLICT })
    failNextGitHubBranchMove(HTTP_STATUS.SERVICE_UNAVAILABLE)
    await expect(save({ files: { "en-US": post({ title: "Outage" }) }, head })).rejects.toMatchObject({ code: ERROR_CODES.INTERNAL_ERROR })
    expect(takeProviderRefusals()).toHaveLength(2)
  })

  it("saves nothing while the GitHub App is not configured", async () => {
    Reflect.set(env, "GITHUB_APP_PRIVATE_KEY", "-----BEGIN RSA PRIVATE KEY-----\nAAAA\n-----END RSA PRIVATE KEY-----")

    await expect(save({ files: { "en-US": post({ title: "Offline" }) } })).resolves.toStrictEqual({ outcome: POST_SAVE.UNCONFIGURED })
  })
})

const draftHead = async (sources: Partial<Record<SupportedLocale, string>>): Promise<string> => {
  const saved = await save({ files: sources })

  return saved.outcome === POST_SAVE.SAVED ? saved.head : ""
}

describe("publishPost", () => {
  it("refuses to publish until every language has its file", async () => {
    const head = await draftHead({ "en-US": post({ title: "Only English" }) })

    await expect(executeMutation({ options: publishPostMutation, variables: { head, slug: SLUG } })).resolves.toStrictEqual({
      locales: I18N.SUPPORTED_LOCALES.filter((locale) => locale !== I18N.DEFAULT_LOCALE),
      outcome: POST_PUBLISH.INCOMPLETE,
    })
  })

  it("opens a pull request for a new post and commits its changelog entry in every language", async () => {
    const head = await draftHead(allLocales("Editor notes"))

    const published = await executeMutation({ options: publishPostMutation, variables: { head, slug: SLUG } })

    expect(published).toMatchObject({ outcome: POST_PUBLISH.PUBLISHED, pullRequest: { number: 1, url: `${APP_GITHUB_URL}/pull/1` } })
    expect(gitHubPullRequests()).toMatchObject([{ branch: draftBranch(SLUG), title: `docs(blog): publish ${SLUG}` }])
    const files = gitHubFilesAt(draftBranch(SLUG))
    expect(files?.get("content/changelog/1.en-US.mdx")).toBe(`- Added: the blog post [Editor notes (en-US)](/blog/${SLUG}).\n`)
    expect(files?.get("content/changelog/1.pl-PL.mdx")).toBe(`- Dodano: wpis na blogu [Editor notes (pl-PL)](/blog/${SLUG}).\n`)
  })

  it("writes a changed entry for a post that main already has, escapes Markdown in titles, and publishes again without a second entry", async () => {
    seedGitHubFiles({ files: filesOf({ "en-US": post({ title: "Old title" }) }) })
    const head = await draftHead({ ...allLocales("Notes"), "en-US": post({ title: "Notes [draft] *two*" }) })

    const first = await executeMutation({ options: publishPostMutation, variables: { head, slug: SLUG } })
    const republishHead = gitHubBranches().get(draftBranch(SLUG)) ?? ""
    const second = await executeMutation({ options: publishPostMutation, variables: { head: republishHead, slug: SLUG } })

    const changedEntry = String.raw`- Changed: the blog post [Notes \[draft\] \*two\*]`
    expect(gitHubFilesAt(draftBranch(SLUG))?.get("content/changelog/1.en-US.mdx")).toBe(`${changedEntry}(/blog/${SLUG}).\n`)
    expect(first.outcome).toBe(POST_PUBLISH.PUBLISHED)
    expect(second).toMatchObject({ outcome: POST_PUBLISH.PUBLISHED, pullRequest: { number: 1 } })
    expect(gitHubBranches().get(draftBranch(SLUG))).toBe(republishHead)
    expect(gitHubPullRequests()).toHaveLength(1)
  })

  it("refuses a head that is not the draft's, and does nothing while the app is not configured", async () => {
    await draftHead(allLocales("Notes"))

    await expect(executeMutation({ options: publishPostMutation, variables: { head: "0".repeat(40), slug: SLUG } })).resolves.toStrictEqual(
      {
        outcome: POST_PUBLISH.CONFLICT,
      },
    )
    Reflect.set(env, "GITHUB_APP_INSTALLATION_ID", "")
    await expect(executeMutation({ options: publishPostMutation, variables: { head: "0".repeat(40), slug: SLUG } })).resolves.toStrictEqual(
      {
        outcome: POST_PUBLISH.UNCONFIGURED,
      },
    )
  })
})

describe("getPublishStatus", () => {
  it("has no pull request before the post is published or while the app is not configured", async () => {
    await expect(executeQuery(publishStatusQuery({ slug: SLUG }))).resolves.toStrictEqual({ pullRequest: undefined })
    Reflect.set(env, "GITHUB_APP_ID", "")
    await expect(executeQuery(publishStatusQuery({ slug: SLUG }))).resolves.toStrictEqual({ pullRequest: undefined })
  })

  it("counts the checks of the pull request's head and says when it is merged", async () => {
    const saved = await save({ files: allLocales("Notes") })
    await executeMutation({
      options: publishPostMutation,
      variables: { head: saved.outcome === POST_SAVE.SAVED ? saved.head : "", slug: SLUG },
    })
    setGitHubCheckRuns({
      runs: [
        { conclusion: GITHUB_CHECK_CONCLUSION.SUCCESS, name: "verify" },
        { conclusion: GITHUB_CHECK_CONCLUSION.SKIPPED, name: "visual" },
        { conclusion: GITHUB_CHECK_CONCLUSION.FAILURE, name: "e2e" },
        { conclusion: null, name: "preview" },
      ],
      sha: gitHubBranches().get(draftBranch(SLUG)) ?? "",
    })
    mergeGitHubPullRequest(1)

    await expect(executeQuery(publishStatusQuery({ slug: SLUG }))).resolves.toMatchObject({
      pullRequest: {
        checks: { failed: [{ name: "e2e", url: `${APP_GITHUB_URL}/runs/e2e` }], passed: 2, pending: 1 },
        isMerged: true,
        number: 1,
      },
    })
  })
})

describe("publishChecksStep", () => {
  const FAILED_CHECK = { name: "e2e", url: `${APP_GITHUB_URL}/runs/e2e` }

  it.each([
    [POST_PUBLISH_STEP.FAILED, { failed: [FAILED_CHECK], passed: 3, pending: 2 }],
    [POST_PUBLISH_STEP.RUNNING, { failed: [], passed: 3, pending: 2 }],
    [POST_PUBLISH_STEP.DONE, { failed: [], passed: 3, pending: 0 }],
  ])("shows the checks as %s", (step, checks) => {
    expect(publishChecksStep(checks)).toBe(step)
  })
})
