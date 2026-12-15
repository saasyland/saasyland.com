import * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { ROUTES } from "~/src/routes"
import { TEST_ACCOUNTS } from "~/e2e/data/accounts"
import { expect, test } from "~/e2e/fixtures/auth"
import { discardChanges, keepEditing, openConsoleDashboard } from "~/e2e/fixtures/unsaved-changes"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import adminMessages from "~/messages/en-US/pages.admin.json" with { type: "json" }
import blogMessages from "~/messages/en-US/pages.admin.blog.json" with { type: "json" }
import localeMessages from "~/messages/en-US/locales.json" with { type: "json" }

const [admin] = TEST_ACCOUNTS
const { editor, newPost } = blogMessages
const { panel } = adminMessages.components.formLanguages

const repositorySchema = zod.object({
  files: zod.record(zod.string(), zod.string()),
  pullRequests: zod.array(zod.object({ number: zod.number(), title: zod.string() })),
})

test("the admin writes a new post in every language, saves it as a draft on its branch and publishes it as a pull request with its changelog entry", async ({
  appPage,
  authPage,
  page,
  request,
}) => {
  const slug = `e2e-${crypto.randomUUID().slice(0, 8)}`
  const branch = `blog/${slug}`

  await authPage.signIn(admin.email)
  await expect(page).toHaveURL(/\/admin\/?$/u)
  await page.goto(ROUTES.ADMIN.BLOG, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()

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
  await expect(page.getByText(new RegExp(`^${editor.published.replace("{number}", String.raw`\d+`)}$`, "u"))).toBeVisible()

  const repository = repositorySchema.parse(await (await request.get(`/__test/github/repository?branch=${branch}`)).json())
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
  await expect(
    page.getByText(editor.status.pullRequestOpen.replace("{number}", String(pullRequest?.number)), { exact: true }),
  ).toBeVisible()
})

test("a post that runs code is refused with the language it is in, and nothing reaches its branch", async ({ appPage, authPage, page, request }) => {
  const slug = `e2e-code-${crypto.randomUUID().slice(0, 8)}`

  await authPage.signIn(admin.email)
  await expect(page).toHaveURL(/\/admin\/?$/u)
  await page.goto(`${ROUTES.ADMIN.BLOG}/${slug}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await page.getByRole("textbox", { exact: true, name: editor.fields.title }).fill("A post with code")
  await page.getByRole("textbox", { exact: true, name: editor.fields.description }).fill("It imports a module.")
  await page.getByRole("radio", { name: editor.markdown.toolbar.source }).click()
  const source = page.getByRole("group", { name: editor.fields.body }).getByRole("textbox")
  await source.click()
  await source.pressSequentially('import { env } from "cloudflare:workers"')
  await source.blur()

  await page.getByRole("button", { name: editor.save }).click()

  await expect(page.getByText(editor.invalid.replace("{languages}", localeMessages["en-US"]))).toBeVisible()
  const repository = repositorySchema.parse(await (await request.get(`/__test/github/repository?branch=blog/${slug}`)).json())
  expect(Object.keys(repository.files)).not.toContain(`content/blog/${slug}.en-US.mdx`)
})

test("the admin is asked before leaving a post with unsaved changes, keeps editing it, and can leave it after discarding them", async ({
  appPage,
  authPage,
  page,
}) => {
  const slug = `e2e-unsaved-${crypto.randomUUID().slice(0, 8)}`

  await authPage.signIn(admin.email)
  await expect(page).toHaveURL(/\/admin\/?$/u)
  await page.goto(`${ROUTES.ADMIN.BLOG}/${slug}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  const title = page.getByRole("textbox", { exact: true, name: editor.fields.title })
  await title.fill("A post nobody saved")

  await openConsoleDashboard(page)
  await keepEditing(page)
  await expect(title).toHaveValue("A post nobody saved")

  await openConsoleDashboard(page)
  await discardChanges(page)
})
