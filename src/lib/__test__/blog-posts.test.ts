import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { executeQuery } from "~/src/platform/testing/lib/query"
import { signInAs } from "~/src/platform/testing/lib/session"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"
import type { BlogIndex, BlogPost } from "~/src/integrations/fumadocs/fumadocs.indexes"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"

import { BLOG_AUTHOR } from "~/src/data/blog"

import { blogPostsQuery } from "~/src/lib/blog-posts"
import { formatPostText } from "~/src/lib/post-text"

const { loadBlogIndex } = vi.hoisted(() => ({ loadBlogIndex: vi.fn<(locale: SupportedLocale) => Promise<BlogIndex>>() }))

vi.mock(import("virtual:content-indexes"), () => ({ loadBlogIndex }))

const FACT_TITLE = "Docs in {languages, number} languages"

interface PostFields {
  readonly date: string
  readonly file?: SupportedLocale
  readonly slug: string
  readonly title: string
  readonly updated?: string
}

const indexEntry = ({ date, file = I18N.DEFAULT_LOCALE, slug, title, updated }: PostFields): BlogPost => ({
  author: BLOG_AUTHOR.PIOTR_BOROWIECKI,
  date,
  description: undefined,
  image: undefined,
  imageAlt: "",
  imageSrcSet: "",
  metaDescription: undefined,
  metaTitle: undefined,
  path: `${slug}.${file}.mdx`,
  readingTimeMinutes: 1,
  summary: undefined,
  tags: [],
  title,
  toc: [],
  updated,
  url: `/blog/${slug}`,
})

const INDEXES: Partial<Record<SupportedLocale, BlogIndex>> = {
  "de-DE": [
    indexEntry({ date: "2026-11-02", file: "de-DE", slug: "pricing", title: FACT_TITLE }),
    indexEntry({ date: "2026-10-01", slug: "launch", title: "Launch notes" }),
  ],
  "en-US": [
    indexEntry({ date: "2026-12-01T00:00:00.000Z", slug: "ownership", title: "Owning the code", updated: "2026-12-01" }),
    indexEntry({ date: "2026-11-02", slug: "pricing", title: FACT_TITLE }),
    indexEntry({ date: "2026-10-01", slug: "launch", title: "Launch notes", updated: "2026-10-20" }),
  ],
  "pl-PL": [indexEntry({ date: "2026-12-01T00:00:00.000Z", file: "pl-PL", slug: "ownership", title: "Własność kodu" })],
}

beforeEach(() => {
  loadBlogIndex.mockImplementation((locale) => Promise.resolve(INDEXES[locale] ?? []))
  signInAs({ role: ROLE_CODES.ADMIN })
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("blogPostsQuery", () => {
  it("lists each published post once, newest first, with the languages it is written in, its title in each, its publication and a later update", async () => {
    const posts = await executeQuery(blogPostsQuery)

    expect(loadBlogIndex.mock.calls.map(([locale]) => locale)).toStrictEqual([...I18N.SUPPORTED_LOCALES])
    expect(posts).toStrictEqual([
      {
        date: new Date("2026-12-01T00:00:00.000Z"),
        id: "ownership",
        locales: ["en-US", "pl-PL"],
        title: { "en-US": "Owning the code", "pl-PL": "Własność kodu" },
        updated: undefined,
      },
      {
        date: new Date("2026-11-02"),
        id: "pricing",
        locales: ["en-US", "de-DE"],
        title: {
          "de-DE": formatPostText({ locale: "de-DE", text: FACT_TITLE }),
          "en-US": formatPostText({ locale: "en-US", text: FACT_TITLE }),
        },
        updated: undefined,
      },
      {
        date: new Date("2026-10-01"),
        id: "launch",
        locales: ["en-US"],
        title: { "en-US": "Launch notes" },
        updated: new Date("2026-10-20"),
      },
    ])
  })

  it("lists the posts for an editor", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.EDITOR }))

    await expect(executeQuery(blogPostsQuery)).resolves.not.toHaveLength(0)
  })

  it("is for staff only", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.CUSTOMER }))

    await expect(executeQuery(blogPostsQuery)).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN })
  })

  it("rejects a signed-out caller", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(null)

    await expect(executeQuery(blogPostsQuery)).rejects.toMatchObject({ code: ERROR_CODES.UNAUTHORIZED })
  })
})
