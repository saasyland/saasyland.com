import { describe, expect, it } from "vite-plus/test"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { LOCALIZED_TEXT_MAX_LENGTH } from "~/src/modules/_core/constants/localized-text"

import { BLOG_AUTHOR, BLOG_TAG } from "~/src/data/blog"

import { type PostFormValues, changedSources, postFormSchema, postFormValues } from "~/src/lib/post-form"

const TODAY = "2026-12-05"

const SHARED = `author: ${BLOG_AUTHOR.PIOTR_BOROWIECKI}\ndate: 2026-11-01\nimage: /images/blog/notes.webp\ntags:\n  - ${BLOG_TAG.RELEASE}\n`

const ENGLISH = `---\ntitle: "Release notes"\nexcerpt: "Short"\n${SHARED}---\n\n- first\n- second\n`

const POLISH = `---\ntitle: "Nowości"\n${SHARED}---\n\nTreść.\n`

const FILES = { "en-US": ENGLISH, "pl-PL": POLISH }

const save = ({ change = {}, edited = [] }: { readonly change?: Partial<PostFormValues>; readonly edited?: readonly SupportedLocale[] }) =>
  changedSources({
    edited: new Set(edited),
    files: FILES,
    today: TODAY,
    values: { ...postFormValues({ files: FILES, today: TODAY }), ...change },
  })

const firstError = (change: Partial<PostFormValues>): string | undefined => {
  const [firstIssue] = postFormSchema.safeParse({ ...postFormValues({ files: FILES, today: TODAY }), ...change }).error?.issues ?? []

  return firstIssue?.message
}

describe("postFormValues", () => {
  it("reads each language's texts and body, and the date, cover and tags from the first one", () => {
    expect(postFormValues({ files: FILES, today: TODAY })).toStrictEqual({
      body: { "en-US": "- first\n- second\n", "pl-PL": "Treść.\n" },
      date: "2026-11-01",
      description: { "en-US": "", "pl-PL": "" },
      excerpt: { "en-US": "Short", "pl-PL": "" },
      image: "/images/blog/notes.webp",
      imageAlt: { "en-US": "", "pl-PL": "" },
      metaDescription: { "en-US": "", "pl-PL": "" },
      metaTitle: { "en-US": "", "pl-PL": "" },
      normalizedBody: {},
      revision: false,
      tags: [BLOG_TAG.RELEASE],
      title: { "en-US": "Release notes", "pl-PL": "Nowości" },
    })
  })

  it("starts a new post empty on today's date", () => {
    expect(postFormValues({ files: {}, today: TODAY })).toMatchObject({ body: {}, date: TODAY, image: "", tags: [], title: {} })
  })

  it("keeps the body of a file whose frontmatter is not a mapping and leaves its fields empty", () => {
    const values = postFormValues({ files: { "de-DE": "---\n- a list\n---\n\nText.\n" }, today: TODAY })

    expect(values).toMatchObject({ body: { "de-DE": "Text.\n" }, date: TODAY, title: { "de-DE": "" } })
  })
})

describe("postFormSchema", () => {
  it("accepts a post with an English title and no cover", () => {
    expect(firstError({ image: "" })).toBeUndefined()
  })

  it.each([
    ["titleRequired", { title: { "en-US": " ", "pl-PL": "Nowości" } }],
    ["tooLong", { excerpt: { "en-US": "a".repeat(LOCALIZED_TEXT_MAX_LENGTH + 1) } }],
    ["dateInvalid", { date: "1 December" }],
    ["imageInvalid", { image: "images/notes.webp" }],
  ])("refuses a post with the error %s", (error, change) => {
    expect(firstError(change)).toBe(error)
  })
})

describe("changedSources", () => {
  it("writes nothing while no value changed", async () => {
    await expect(save({})).resolves.toStrictEqual({})
  })

  it("writes a changed text only to the file of its language", async () => {
    await expect(save({ change: { title: { "en-US": "Release notes", "pl-PL": "Zmiany" } } })).resolves.toStrictEqual({
      "pl-PL": POLISH.replace("Nowości", "Zmiany"),
    })
  })

  it("ignores the editor's normalized body until the admin edits it, then keeps the blocks left alone", async () => {
    const body = { "en-US": "* first\n* second\n\nMore.\n", "pl-PL": "Treść.\n" }
    const normalizedBody = { "en-US": "* first\n* second\n" }

    await expect(save({ change: { body, normalizedBody } })).resolves.toStrictEqual({})
    await expect(save({ change: { body, normalizedBody }, edited: ["en-US"] })).resolves.toStrictEqual({ "en-US": `${ENGLISH}\nMore.\n` })
  })

  it("saves a body edited as source, which the editor never normalized", async () => {
    const body = { "en-US": "- first\n- second\n\nMore.\n", "pl-PL": "Treść.\n" }

    await expect(save({ change: { body }, edited: ["en-US"] })).resolves.toStrictEqual({ "en-US": `${ENGLISH}\nMore.\n` })
  })

  it("adds a language once it has a title, with the author and the shared fields", async () => {
    const body = { "de-DE": "Text.\n", "en-US": "- first\n- second\n", "pl-PL": "Treść.\n" }
    const title = { "de-DE": "Neuigkeiten", "en-US": "Release notes", "pl-PL": "Nowości" }

    await expect(save({ change: { body }, edited: ["de-DE"] })).resolves.toStrictEqual({})

    await expect(save({ change: { body, title }, edited: ["de-DE"] })).resolves.toStrictEqual({
      "de-DE": `---\ntitle: "Neuigkeiten"\n${SHARED}---\n\nText.\n`,
    })
  })

  it("dates a revision with today", async () => {
    const { "en-US": english } = await save({ change: { revision: true } })

    expect(english).toContain(`updated: ${TODAY}\n`)
  })
})
