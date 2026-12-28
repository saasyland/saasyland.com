import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { BLOG } from "~/src/modules/_core/constants/blog"
import { LOCALIZED_TEXT } from "~/src/modules/_core/constants/localized-text"
import type { Blog } from "~/src/modules/_core/types/blog"
import { blogZodSchemas } from "~/src/modules/_core/zod/blog"

import { changedSources, postFormValues } from "~/src/lib/blog/post-form"

const TODAY = "2026-12-05"

const SHARED = `author: ${BLOG.AUTHOR.PIOTR_BOROWIECKI}\ndate: 2026-11-01\nimage: /images/blog/notes.webp\ntags:\n  - ${BLOG.TAG.RELEASE}\n`

const ENGLISH = `---\ntitle: "Release notes"\nexcerpt: "Short"\n${SHARED}---\n\n- first\n- second\n`

const POLISH = `---\ntitle: "Nowości"\n${SHARED}---\n\nTreść.\n`

const FILES = { [I18N.SUPPORTED_LOCALE.EN_US]: ENGLISH, [I18N.SUPPORTED_LOCALE.PL_PL]: POLISH }

const save = ({ change = {}, edited = [] }: { readonly change?: Partial<Blog["postForm"]>; readonly edited?: readonly I18n["locale"][] }) =>
  changedSources({
    edited: new Set(edited),
    files: FILES,
    today: TODAY,
    values: { ...postFormValues({ files: FILES, today: TODAY }), ...change },
  })

const firstError = (change: Partial<Blog["postForm"]>): string | undefined =>
  blogZodSchemas.postForm.safeParse({ ...postFormValues({ files: FILES, today: TODAY }), ...change }).error?.issues[0]?.message

describe(postFormValues, () => {
  it("reads each language's texts and body, and the date, cover and tags from the first one", () => {
    expect(postFormValues({ files: FILES, today: TODAY })).toStrictEqual({
      body: { [I18N.SUPPORTED_LOCALE.EN_US]: "- first\n- second\n", [I18N.SUPPORTED_LOCALE.PL_PL]: "Treść.\n" },
      date: "2026-11-01",
      description: { [I18N.SUPPORTED_LOCALE.EN_US]: "", [I18N.SUPPORTED_LOCALE.PL_PL]: "" },
      excerpt: { [I18N.SUPPORTED_LOCALE.EN_US]: "Short", [I18N.SUPPORTED_LOCALE.PL_PL]: "" },
      image: "/images/blog/notes.webp",
      imageAlt: { [I18N.SUPPORTED_LOCALE.EN_US]: "", [I18N.SUPPORTED_LOCALE.PL_PL]: "" },
      metaDescription: { [I18N.SUPPORTED_LOCALE.EN_US]: "", [I18N.SUPPORTED_LOCALE.PL_PL]: "" },
      metaTitle: { [I18N.SUPPORTED_LOCALE.EN_US]: "", [I18N.SUPPORTED_LOCALE.PL_PL]: "" },
      normalizedBody: {},
      revision: false,
      tags: [BLOG.TAG.RELEASE],
      title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Release notes", [I18N.SUPPORTED_LOCALE.PL_PL]: "Nowości" },
    })
  })

  it("starts a new post empty on today's date", () => {
    expect(postFormValues({ files: {}, today: TODAY })).toMatchObject({ body: {}, date: TODAY, image: "", tags: [], title: {} })
  })

  it("keeps the body of a file whose frontmatter is not a mapping and leaves its fields empty", () => {
    const values = postFormValues({ files: { [I18N.SUPPORTED_LOCALE.DE_DE]: "---\n- a list\n---\n\nText.\n" }, today: TODAY })

    expect(values).toMatchObject({
      body: { [I18N.SUPPORTED_LOCALE.DE_DE]: "Text.\n" },
      date: TODAY,
      title: { [I18N.SUPPORTED_LOCALE.DE_DE]: "" },
    })
  })
})

describe("the form of a post", () => {
  it("accepts a post with an English title and no cover", () => {
    expect(firstError({ image: "" })).toBeUndefined()
  })

  it.each([
    ["titleRequired", { title: { [I18N.SUPPORTED_LOCALE.EN_US]: " ", [I18N.SUPPORTED_LOCALE.PL_PL]: "Nowości" } }],
    ["tooLong", { excerpt: { [I18N.SUPPORTED_LOCALE.EN_US]: "a".repeat(LOCALIZED_TEXT.MAX_LENGTH + 1) } }],
    ["dateInvalid", { date: "1 December" }],
    ["imageInvalid", { image: "images/notes.webp" }],
  ])("refuses a post with the error %s", (key, change) => {
    expect(firstError(change)).toBe(key)
  })
})

describe(changedSources, () => {
  it("writes nothing while no value changed", async () => {
    await expect(save({})).resolves.toStrictEqual({})
  })

  it("writes a changed text only to the file of its language", async () => {
    await expect(
      save({ change: { title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Release notes", [I18N.SUPPORTED_LOCALE.PL_PL]: "Zmiany" } } }),
    ).resolves.toStrictEqual({
      [I18N.SUPPORTED_LOCALE.PL_PL]: POLISH.replace("Nowości", "Zmiany"),
    })
  })

  it("ignores the editor's normalized body until the admin edits it, then keeps the blocks left alone", async () => {
    const body = { [I18N.SUPPORTED_LOCALE.EN_US]: "* first\n* second\n\nMore.\n", [I18N.SUPPORTED_LOCALE.PL_PL]: "Treść.\n" }
    const normalizedBody = { [I18N.SUPPORTED_LOCALE.EN_US]: "* first\n* second\n" }

    await expect(save({ change: { body, normalizedBody } })).resolves.toStrictEqual({})
    await expect(save({ change: { body, normalizedBody }, edited: [I18N.SUPPORTED_LOCALE.EN_US] })).resolves.toStrictEqual({
      [I18N.SUPPORTED_LOCALE.EN_US]: `${ENGLISH}\nMore.\n`,
    })
  })

  it("saves a body edited as source, which the editor never normalized", async () => {
    const body = { [I18N.SUPPORTED_LOCALE.EN_US]: "- first\n- second\n\nMore.\n", [I18N.SUPPORTED_LOCALE.PL_PL]: "Treść.\n" }

    await expect(save({ change: { body }, edited: [I18N.SUPPORTED_LOCALE.EN_US] })).resolves.toStrictEqual({
      [I18N.SUPPORTED_LOCALE.EN_US]: `${ENGLISH}\nMore.\n`,
    })
  })

  it("adds a language once it has a title, with the author and the shared fields", async () => {
    const body = {
      [I18N.SUPPORTED_LOCALE.DE_DE]: "Text.\n",
      [I18N.SUPPORTED_LOCALE.EN_US]: "- first\n- second\n",
      [I18N.SUPPORTED_LOCALE.PL_PL]: "Treść.\n",
    }
    const title = {
      [I18N.SUPPORTED_LOCALE.DE_DE]: "Neuigkeiten",
      [I18N.SUPPORTED_LOCALE.EN_US]: "Release notes",
      [I18N.SUPPORTED_LOCALE.PL_PL]: "Nowości",
    }

    await expect(save({ change: { body }, edited: [I18N.SUPPORTED_LOCALE.DE_DE] })).resolves.toStrictEqual({})

    await expect(save({ change: { body, title }, edited: [I18N.SUPPORTED_LOCALE.DE_DE] })).resolves.toStrictEqual({
      [I18N.SUPPORTED_LOCALE.DE_DE]: `---\ntitle: "Neuigkeiten"\n${SHARED}---\n\nText.\n`,
    })
  })

  it("dates a revision with today", async () => {
    const { [I18N.SUPPORTED_LOCALE.EN_US]: english } = await save({ change: { revision: true } })

    expect(english).toContain(`updated: ${TODAY}\n`)
  })
})
