import { screen, within } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { TEST_STAR_COUNT } from "~/src/integrations/github/__test__/fixtures/star-count"
import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { SEO } from "~/src/modules/_core/constants/seo"
import { STAR_COUNT } from "~/src/modules/_core/constants/star-count"
import type { Blog } from "~/src/modules/_core/types/blog"

import { NOTES, landingNotes, noteCard, seedLanding } from "~/src/routes/__test__/data/blog-notes"

import { comparedPostsQuery } from "~/src/lib/blog/compared-posts"
import { landingNotesQuery } from "~/src/lib/landing/landing-notes"
import { present } from "~/src/lib/testing/lib/present"
import { renderPage } from "~/src/lib/testing/render/page"

import commonMessages from "~/messages/en-US/common.json"
import navigationMessages from "~/messages/en-US/components.custom.navigation.json"
import notFoundMessages from "~/messages/en-US/errors.not-found.json"
import compareMessages from "~/messages/en-US/pages.landing.compare.content.json"
import landingMessages from "~/messages/en-US/pages.landing.json"
import notesMessages from "~/messages/en-US/pages.landing.notes.json"
import { ROUTES } from "~/src/routes"

const UNKNOWN_PATH = "/no/such/page"

const renderNotes = async (notes: Blog["landingNotes"]) => {
  await renderPage({
    path: ROUTES.HOME,

    seed: (queryClient) => {
      seedLanding(queryClient)
      queryClient.setQueryData(landingNotesQuery(I18N.DEFAULT_LOCALE).queryKey, notes)
    },
  })

  return present(screen.getByRole("heading", { level: 2, name: notesMessages.title }).closest("section"))
}

describe("the frame of the public pages", () => {
  it("answers an unknown path with the not-found page between the site header and footer, kept out of search results", async () => {
    await renderPage({ path: UNKNOWN_PATH })

    expect(screen.getByRole("heading", { level: 1, name: notFoundMessages.title })).toBeVisible()
    expect(screen.getByText(notFoundMessages.metadata.description)).toBeVisible()
    expect(screen.getByRole("link", { name: commonMessages.backHome })).toHaveAttribute("href", ROUTES.HOME)
    expect(screen.getByRole("navigation", { name: navigationMessages.ariaLabel })).toBeVisible()
    expect(screen.getByRole("contentinfo")).toBeVisible()
    expect(document.querySelector("meta[name=robots]")).toHaveAttribute("content", SEO.ROBOTS.NOINDEX)
  })

  it.each([ROUTES.TERMS, UNKNOWN_PATH])("starts %s below the fixed site header", async (path) => {
    await renderPage({ path })

    expect(screen.getByRole("main")).toHaveClass("pt-header")
  })

  it("lets the landing page draw its hero under the site header, below the language suggestion bar when one shows", async () => {
    await renderPage({ path: ROUTES.HOME, seed: seedLanding })

    expect(screen.getByRole("main")).not.toHaveClass("pt-header")
    expect(screen.getByRole("main")).toHaveClass("pt-locale-banner")
  })
})

describe("the landing page", () => {
  it("shows the headline, the cached stars, the installation controls and the public navigation", async () => {
    await renderPage({ path: ROUTES.HOME, seed: seedLanding })

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      formattedText({ message: landingMessages.hero.title, values: { accent: (chunks) => chunks } }),
    )

    for (const stars of screen.getAllByText(new Intl.NumberFormat(I18N.SUPPORTED_LOCALE.EN_US).format(TEST_STAR_COUNT), {
      selector: `[${STAR_COUNT.SLOT}]`,
    })) {
      expect(stars).toBeVisible()
    }

    expect(screen.getAllByRole("radio", { name: "bun" })).toHaveLength(2)
    expect(screen.getByRole("contentinfo")).toBeVisible()
    expect(screen.getByRole("navigation", { name: navigationMessages.ariaLabel })).toBeVisible()
  })

  it("describes the organisation in its structured data", async () => {
    await renderPage({ path: ROUTES.HOME, seed: seedLanding })

    const structuredData = present(document.querySelector(`script[type="${HTTP.CONTENT_TYPE.LD_JSON}"]`)?.textContent)

    expect(JSON.parse(structuredData)).toStrictEqual(SEO.SITE_STRUCTURED_DATA)
  })

  it("links every comparison post from the comparison section, grouped into starter kits and the stack", async () => {
    await renderPage({ path: ROUTES.HOME, seed: seedLanding })

    const compared = within(present(screen.getByRole("heading", { level: 3, name: compareMessages.title }).parentElement))

    expect(compared.getAllByRole("heading", { level: 4 }).map((heading) => heading.textContent)).toStrictEqual([
      compareMessages.groups.kits,
      compareMessages.groups.stack,
    ])
    expect(compared.getByRole("link", { name: "ShipFast Alternative" })).toHaveAttribute("href", "/blog/shipfast")
    expect(compared.getByRole("link", { name: "Vercel vs Cloudflare" })).toHaveAttribute("href", "/blog/vercel")
  })

  it("leaves the comparison links out when no post compares", async () => {
    await renderPage({
      path: ROUTES.HOME,

      seed: (queryClient) => {
        seedLanding(queryClient)
        queryClient.setQueryData(comparedPostsQuery(I18N.DEFAULT_LOCALE).queryKey, [])
      },
    })

    expect(screen.queryByRole("heading", { level: 3, name: compareMessages.title })).toBeNull()
  })
})

describe("the notes of the landing page", () => {
  it("lead with the featured post and its cover, then list the latest posts in the order the server selected them", async () => {
    const lead = {
      ...noteCard({ slug: "featured", title: "Featured" }),
      image: "/images/blog/featured.webp",
      imageSrcSet: "/_build/featured-640-1a2b3c4d.webp 640w, /_build/featured-1584-5e6f7a8b.webp 1584w",
    }
    const section = await renderNotes({ ...landingNotes(NOTES), lead })
    const notes = within(section)
    const cover = section.querySelector(`img[src="${lead.image}"]`)

    expect(notes.getByRole("heading", { level: 3, name: "Featured" })).toBeVisible()
    expect(notes.getByRole("link", { name: "Featured" })).toHaveAttribute("href", "/blog/featured")
    expect(cover).toHaveAttribute("loading", "lazy")
    expect(cover).toHaveAttribute("srcset", lead.imageSrcSet)
    expect(notes.getByRole("heading", { level: 3, name: notesMessages.latest })).toBeVisible()
    expect(notes.getAllByRole("heading", { level: 4 }).map((heading) => heading.textContent)).toStrictEqual(["Recent", "Older"])
    expect(notes.getAllByText(/5 min read/u)).toHaveLength(3)
    expect(notes.getByRole("link", { name: notesMessages.cta })).toHaveAttribute("href", ROUTES.BLOG.INDEX)
  })

  it("stay without a lead post or summaries", async () => {
    const section = await renderNotes(landingNotes([]))

    expect(within(section).queryByRole("heading", { level: 4 })).toBeNull()
    expect(section.querySelector("[data-slot=post-cover]")).toBeNull()
    expect(within(section).getByRole("link", { name: notesMessages.cta })).toHaveAttribute("href", ROUTES.BLOG.INDEX)
  })

  it("draw a cover for a lead post without an image and leave out missing summaries", async () => {
    const lead = { ...noteCard({ slug: "lead", title: "Lead" }), summary: undefined }
    const plain = { ...noteCard({ slug: "plain", title: "Plain" }), summary: undefined }
    const section = await renderNotes({ latest: [plain], lead })

    expect(section.querySelector("[data-slot=post-cover]")).toHaveAttribute("aria-hidden", "true")
    expect(within(section).queryByText("Article summary")).toBeNull()
  })
})
