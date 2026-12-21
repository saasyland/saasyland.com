import * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { expect, signInAsAdmin, test } from "~/e2e/fixtures/auth"
import localeMessages from "~/messages/en-US/locales.json" with { type: "json" }
import blogMessages from "~/messages/en-US/pages.admin.blog.json" with { type: "json" }
import adminMessages from "~/messages/en-US/pages.admin.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const { editor, newPost } = blogMessages
const { panel } = adminMessages.components.formLanguages

const pullRequestSchema = zod.object({ number: zod.number(), title: zod.string() })

const repositorySchema = zod.object({
  files: zod.record(zod.string(), zod.string()),
  pullRequests: zod.array(pullRequestSchema),
})

test("the admin writes a new post in every language, saves it as a draft on its branch and publishes it as a pull request with its changelog entry", async ({
  appPage,
  page,
  request,
}) => {
  const slug = `e2e-${crypto.randomUUID().slice(0, 8)}`
  const branch = `blog/${slug}`

  await signInAsAdmin(page)
  await appPage.open(ROUTES.ADMIN.BLOG)

  await page.getByRole("button", { name: newPost.open }).click()
  const dialog = page.getByRole("dialog", { name: newPost.title })
  await dialog.getByRole("textbox", { name: newPost.slug }).fill(slug)
  await dialog.getByRole("button", { name: newPost.create }).click()
  await expect(page).toHaveURL(new RegExp(`/admin/blog/${slug}$`, "u"))
  await appPage.waitForAppReady()

  await page.getByRole("textbox", { exact: true, name: editor.fields.title }).fill("Notes from the editor")
  await page.getByRole("textbox", { exact: true, name: editor.fields.description }).fill("A post written in the admin.")
  const body = page.getByRole("group", { name: editor.fields.body }).getByRole("textbox")
  await body.click()
  await body.pressSequentially("Written in the visual editor.")

  await page.getByRole("button", { name: panel.open }).click()
  const sheet = page.getByRole("dialog", { name: panel.title })
  for (const locale of I18N.SUPPORTED_LOCALES.filter((candidate) => candidate !== I18N.DEFAULT_LOCALE)) {
    await sheet.locator(`#translation-title-${locale}`).fill(`Notes (${locale})`)
  }

  await sheet.getByRole("button", { name: panel.done }).click()

  await page.getByRole("button", { name: editor.save }).click()
  await expect(page.getByText(editor.saved)).toBeVisible()
  await expect(page.getByText(editor.status.draftSaved, { exact: true })).toBeVisible()

  await page.getByRole("button", { exact: true, name: editor.publish }).click()
  const published = editor.published.replace("{number}", String.raw`\d+`)
  await expect(page.getByText(new RegExp(`^${published}$`, "u"))).toBeVisible()

  const response = await request.get(`/__test/github/repository?branch=${branch}`)
  const repository = repositorySchema.parse(await response.json())
  const englishPost = repository.files[`content/blog/${slug}.en-US.mdx`] ?? ""
  expect(englishPost).toContain('title: "Notes from the editor"')
  expect(englishPost).toContain("Written in the visual editor.")
  for (const locale of I18N.SUPPORTED_LOCALES) {
    expect(Object.keys(repository.files)).toContain(`content/blog/${slug}.${locale}.mdx`)
  }

  const [pullRequest] = repository.pullRequests
  expect(pullRequest?.title).toBe(`docs(blog): publish ${slug}`)
  expect(repository.files[`content/changelog/${String(pullRequest?.number)}.en-US.mdx`]).toBe(
    `- Added: the blog post [Notes from the editor](/blog/${slug}).\n`,
  )
  const opened = editor.status.pullRequestOpen.replace("{number}", String(pullRequest?.number))
  await expect(page.getByText(opened, { exact: true })).toBeVisible()
})

test("a post that runs code is refused with the language it is in, and nothing reaches its branch", async ({ appPage, page, request }) => {
  const slug = `e2e-code-${crypto.randomUUID().slice(0, 8)}`

  await signInAsAdmin(page)
  await appPage.open(`${ROUTES.ADMIN.BLOG}/${slug}`)
  await page.getByRole("textbox", { exact: true, name: editor.fields.title }).fill("A post with code")
  await page.getByRole("textbox", { exact: true, name: editor.fields.description }).fill("It imports a module.")
  await page.getByRole("radio", { name: editor.markdown.toolbar.source }).click()
  const source = page.getByRole("group", { name: editor.fields.body }).getByRole("textbox")
  await source.click()
  await source.pressSequentially('import { env } from "cloudflare:workers"')
  await source.blur()

  await page.getByRole("button", { name: editor.save }).click()

  await expect(page.getByText(editor.invalid.replace("{languages}", localeMessages["en-US"]))).toBeVisible()
  const response = await request.get(`/__test/github/repository?branch=blog/${slug}`)
  const repository = repositorySchema.parse(await response.json())
  expect(Object.keys(repository.files)).not.toContain(`content/blog/${slug}.en-US.mdx`)
})
