import { describe, expect, it } from "vite-plus/test"

import { fumadocsZodSchemas } from "~/src/integrations/fumadocs/fumadocs.zod"

import { BLOG } from "~/src/modules/_core/constants/blog"

const POST = { author: BLOG.AUTHOR.PIOTR_BOROWIECKI, title: "Release" } as const

describe("blog post author", () => {
  it("accepts an author BLOG.AUTHORS describes and refuses any other", () => {
    expect(fumadocsZodSchemas.blog.safeParse({ ...POST, date: "2026-08-15" }).success).toBe(true)
    expect(fumadocsZodSchemas.blog.safeParse({ ...POST, author: "someone-else", date: "2026-08-15" }).success).toBe(false)
    expect(fumadocsZodSchemas.blog.safeParse({ date: "2026-08-15", title: "Release" }).success).toBe(false)
  })
})

describe("blog post dates", () => {
  it.each([
    { date: "2026-08-15", updated: undefined },
    { date: "2026-08-15", updated: "2026-08-15" },
    { date: "2026-08-15", updated: "2026-11-17" },
  ])("accepts a post published on $date and updated on $updated", ({ date, updated }) => {
    expect(fumadocsZodSchemas.blog.safeParse({ ...POST, date, updated }).success).toBe(true)
  })

  it("refuses an update earlier than the first publication", () => {
    const { error } = fumadocsZodSchemas.blog.safeParse({ ...POST, date: "2026-11-17", updated: "2026-08-15" })

    expect(error?.issues).toMatchObject([{ message: "updated is earlier than date, the first publication", path: ["updated"] }])
  })

  it.each(["15 August 2026", "2026-08-15T10:00:00Z", "2026-13-01"])("refuses %s, which is not a calendar date", (date) => {
    expect(fumadocsZodSchemas.blog.safeParse({ ...POST, date }).success).toBe(false)
  })
})

describe("blog post cover", () => {
  it("accepts a post without a cover, and a cover with the alt text that describes it", () => {
    expect(fumadocsZodSchemas.blog.safeParse({ ...POST, date: "2026-08-15" }).data?.imageAlt).toBe("")
    expect(fumadocsZodSchemas.blog.safeParse({ ...POST, date: "2026-08-15", image: "/cover.webp", imageAlt: "A diagram" }).success).toBe(
      true,
    )
  })

  it("refuses a cover without alt text", () => {
    const { error } = fumadocsZodSchemas.blog.safeParse({ ...POST, date: "2026-08-15", image: "/cover.webp" })

    expect(error?.issues).toMatchObject([{ message: "image needs an imageAlt that describes the cover", path: ["imageAlt"] }])
  })
})

describe("docs page", () => {
  it("keeps a search title and description beside the visible title and description", () => {
    expect(
      fumadocsZodSchemas.docs.parse({ description: "Lead", metaDescription: "Snippet", metaTitle: "Search title", title: "Page" }),
    ).toMatchObject({
      description: "Lead",
      metaDescription: "Snippet",
      metaTitle: "Search title",
      title: "Page",
    })
  })
})
