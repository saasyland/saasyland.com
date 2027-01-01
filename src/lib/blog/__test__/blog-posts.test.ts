import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { BLOG } from "~/src/modules/_core/constants/blog"
import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"

import { blogPostsQuery } from "~/src/lib/blog/blog-posts"
import { formatPostText } from "~/src/lib/blog/post-text"
import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const { loadBlogIndex } = vi.hoisted(() => ({ loadBlogIndex: vi.fn<(locale: I18n["locale"]) => Promise<Fumadocs["blogIndex"]>>() }))

vi.mock(import("virtual:content-indexes"), () => ({ loadBlogIndex }))

const FACT_TITLE = "Docs in {languages, number} languages"

const indexEntry = ({
  date,
  file = I18N.DEFAULT_LOCALE,
  slug,
  title,
  updated,
}: {
  readonly date: string
  readonly file?: I18n["locale"]
  readonly slug: string
  readonly title: string
  readonly updated?: string
}): Fumadocs["blogPost"] => ({
  author: BLOG.AUTHOR.PIOTR_BOROWIECKI,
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

const INDEXES: Partial<Record<I18n["locale"], Fumadocs["blogIndex"]>> = {
  [I18N.SUPPORTED_LOCALE.DE_DE]: [
    indexEntry({ date: "2026-11-02", file: I18N.SUPPORTED_LOCALE.DE_DE, slug: "pricing", title: FACT_TITLE }),
    indexEntry({ date: "2026-10-01", slug: "launch", title: "Launch notes" }),
  ],
  [I18N.SUPPORTED_LOCALE.EN_US]: [
    indexEntry({ date: "2026-12-01T00:00:00.000Z", slug: "ownership", title: "Owning the code", updated: "2026-12-01" }),
    indexEntry({ date: "2026-11-02", slug: "pricing", title: FACT_TITLE }),
    indexEntry({ date: "2026-10-01", slug: "launch", title: "Launch notes", updated: "2026-10-20" }),
  ],
  [I18N.SUPPORTED_LOCALE.PL_PL]: [
    indexEntry({ date: "2026-12-01T00:00:00.000Z", file: I18N.SUPPORTED_LOCALE.PL_PL, slug: "ownership", title: "Własność kodu" }),
  ],
}

beforeEach(() => {
  loadBlogIndex.mockImplementation((locale) => Promise.resolve(INDEXES[locale] ?? []))
  signInAs({ role: AUTH.ROLE.ADMIN })
})

describe("the list of blog posts", () => {
  it("lists each published post once, newest first, with the languages it is written in, its title in each, its publication and a later update", async () => {
    const posts = await executeQuery(blogPostsQuery)

    expect(loadBlogIndex.mock.calls.map(([locale]) => locale)).toStrictEqual([...I18N.SUPPORTED_LOCALES])
    expect(posts).toStrictEqual([
      {
        date: new Date("2026-12-01T00:00:00.000Z"),
        id: "ownership",
        locales: [I18N.SUPPORTED_LOCALE.EN_US, I18N.SUPPORTED_LOCALE.PL_PL],
        title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Owning the code", [I18N.SUPPORTED_LOCALE.PL_PL]: "Własność kodu" },
        updated: undefined,
      },
      {
        date: new Date("2026-11-02"),
        id: "pricing",
        locales: [I18N.SUPPORTED_LOCALE.EN_US, I18N.SUPPORTED_LOCALE.DE_DE],
        title: {
          [I18N.SUPPORTED_LOCALE.DE_DE]: formatPostText({ locale: I18N.SUPPORTED_LOCALE.DE_DE, text: FACT_TITLE }),
          [I18N.SUPPORTED_LOCALE.EN_US]: formatPostText({ locale: I18N.SUPPORTED_LOCALE.EN_US, text: FACT_TITLE }),
        },
        updated: undefined,
      },
      {
        date: new Date("2026-10-01"),
        id: "launch",
        locales: [I18N.SUPPORTED_LOCALE.EN_US],
        title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Launch notes" },
        updated: new Date("2026-10-20"),
      },
    ])
  })

  it("lists the posts for an editor", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ role: AUTH.ROLE.EDITOR }))

    await expect(executeQuery(blogPostsQuery)).resolves.not.toHaveLength(0)
  })

  it("is for staff only", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ role: AUTH.ROLE.CUSTOMER }))

    await expect(executeQuery(blogPostsQuery)).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN.code })
  })

  it("rejects a signed-out caller", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(null)

    await expect(executeQuery(blogPostsQuery)).rejects.toMatchObject({ code: ERROR_CODES.UNAUTHORIZED.code })
  })
})
