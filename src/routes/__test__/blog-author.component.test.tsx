import { screen } from "@testing-library/react"
import type { loadBlogIndex } from "virtual:content-indexes"
import { describe, expect, it, vi } from "vite-plus/test"

import { matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { BLOG } from "~/src/modules/_core/constants/blog"
import { SEO } from "~/src/modules/_core/constants/seo"

import { indexedPost } from "~/src/routes/__test__/data/blog-notes"
import { renderBlog, sectionTitled } from "~/src/routes/__test__/fixtures/blog"

import { authorPhotoSrcSet } from "~/src/lib/blog/author-photo"
import { authorNode } from "~/src/lib/blog/blog-seo"
import { buildTitle } from "~/src/lib/seo/seo"
import { structuredData } from "~/src/lib/testing/lib/structured-data"

import authorsMessages from "~/messages/en-US/pages.authors.json"
import messages from "~/messages/en-US/pages.blog.json"
import plMessages from "~/messages/pl-PL/pages.blog.json"
import { APP_NAME, APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

vi.mock(import("virtual:content-indexes"), () => ({ loadBlogIndex: vi.fn<typeof loadBlogIndex>() }))

const AUTHOR = BLOG.AUTHORS[BLOG.AUTHOR.PIOTR_BOROWIECKI]

const AUTHOR_PATH = `${ROUTES.AUTHORS.BASE}/${BLOG.AUTHOR.PIOTR_BOROWIECKI}`

const POST = indexedPost({ slug: "guide", title: "Complete guide" })

describe("the author page", () => {
  it("introduces the author with the photo, role, biography and profiles, then lists every post by the author", async () => {
    await renderBlog({ path: AUTHOR_PATH, posts: [POST] })
    const { bio, role } = messages.authors[BLOG.AUTHOR.PIOTR_BOROWIECKI]
    const posts = sectionTitled(`Posts by ${AUTHOR.name}`)
    const photo = screen.getByRole("img", { name: AUTHOR.name })

    expect(screen.getByRole("heading", { level: 1, name: AUTHOR.name })).toBeVisible()
    expect(screen.getByText(matchedText(role))).toBeVisible()
    expect(screen.getByText(matchedText(bio))).toBeVisible()
    expect(photo).toHaveAttribute("fetchpriority", "high")
    expect(photo).toHaveAttribute("loading", "eager")
    expect(photo).toHaveAttribute("src", AUTHOR.image)
    expect(photo).toHaveAttribute("srcset", authorPhotoSrcSet(AUTHOR.image))
    expect(photo).toHaveAttribute("sizes", "(min-width: 48rem) 9rem, 7rem")
    expect(screen.getByRole("link", { name: `${AUTHOR.name} on LinkedIn` })).toHaveAttribute("rel", "me noopener noreferrer")
    expect(posts.getByRole("link", { name: POST.title })).toHaveAttribute("href", POST.url)
    expect(posts.getByText("1 post")).toBeVisible()
    expect(screen.getByText(authorsMessages.disclaimer)).toBeVisible()
    expect(screen.getByRole("link", { name: messages.post.backToBlog })).toHaveAttribute("href", ROUTES.BLOG.INDEX)
  })

  it("lists no posts in a language the author has not published in", async () => {
    await renderBlog({ path: AUTHOR_PATH, posts: [] })
    const posts = sectionTitled(`Posts by ${AUTHOR.name}`)

    expect(posts.getByText("0 posts")).toBeVisible()
    expect(posts.queryByRole("link")).toBeNull()
  })

  it("describes itself as a profile of the author, reached from the blog, in the page's language", async () => {
    await renderBlog({ locale: I18N.SUPPORTED_LOCALE.PL_PL, path: AUTHOR_PATH, posts: [POST] })
    const { bio, role } = plMessages.authors[BLOG.AUTHOR.PIOTR_BOROWIECKI]
    const person = authorNode({ author: { ...AUTHOR, bio, id: BLOG.AUTHOR.PIOTR_BOROWIECKI, role }, locale: I18N.SUPPORTED_LOCALE.PL_PL })

    expect(screen.getByText(matchedText(bio))).toBeVisible()
    expect(screen.getByRole("link", { name: POST.title })).toHaveAttribute("href", "/pl-PL/blog/guide")
    expect(structuredData()).toStrictEqual({
      "@context": SEO.SCHEMA.CONTEXT,
      "@graph": [
        {
          "@id": person.url,
          "@type": "ProfilePage",
          description: bio,
          inLanguage: I18N.SUPPORTED_LOCALE.PL_PL,
          mainEntity: { "@id": person["@id"] },
          name: buildTitle({ locale: I18N.SUPPORTED_LOCALE.PL_PL, title: person.name }),
          url: person.url,
        },
        person,
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", item: `${APP_URL}/pl-PL`, name: APP_NAME, position: 1 },
            { "@type": "ListItem", item: `${APP_URL}/pl-PL/blog`, name: plMessages.name, position: 2 },
            { "@type": "ListItem", item: person.url, name: person.name, position: 3 },
          ],
        },
      ],
    })
  })
})
