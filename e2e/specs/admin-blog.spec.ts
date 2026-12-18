import { globSync, readFileSync } from "node:fs"
import { basename } from "node:path"

import { frontmatter } from "fumadocs-core/content/md/frontmatter"
import * as zod from "zod"

import { FEATURED_BLOG_POSTS } from "~/src/data/blog"
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { ROUTES } from "~/src/routes"
import { TEST_ACCOUNTS } from "~/e2e/data/accounts"
import { expect, test } from "~/e2e/fixtures/auth"
import { gridOf, showLargestPage } from "~/e2e/fixtures/data-grid"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import locales from "~/messages/en-US/locales.json" with { type: "json" }
import blogMessages from "~/messages/en-US/pages.admin.blog.json" with { type: "json" }

const [admin] = TEST_ACCOUNTS
const [LEAD = ""] = FEATURED_BLOG_POSTS
const ENGLISH_POST = ".en-US.mdx"

const postSchema = zod.object({ date: zod.coerce.date(), published: zod.boolean().default(true) })

const readPost = (file: string) => postSchema.parse(frontmatter(readFileSync(file, "utf8")).data)

const PUBLISHED_SLUGS = globSync(`content/blog/*${ENGLISH_POST}`)
  .filter((file) => readPost(file).published)
  .map((file) => basename(file, ENGLISH_POST))

const LEAD_DATE = new Intl.DateTimeFormat(I18N.DEFAULT_LOCALE, I18N.FORMATS.dateTime.calendarDate).format(
  readPost(`content/blog/${LEAD}${ENGLISH_POST}`).date,
)

test("the blog list shows every published post with the languages it is written in, its dates and a link to it on the site", async ({
  appPage,
  authPage,
  page,
}) => {
  await authPage.signIn(admin.email)
  await expect(page).toHaveURL(/\/admin\/?$/u)
  await page.goto(ROUTES.ADMIN.BLOG, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  const grid = gridOf({ page, label: blogMessages.title })
  await showLargestPage(grid)

  const rows = grid.locator("tbody tr")
  await expect(rows).toHaveCount(PUBLISHED_SLUGS.length)
  for (const slug of PUBLISHED_SLUGS) {
    await expect(rows.filter({ hasText: `${ROUTES.BLOG.INDEX}/${slug}` })).toHaveCount(1)
  }

  const lead = rows.filter({ hasText: `${ROUTES.BLOG.INDEX}/${LEAD}` })
  for (const locale of I18N.SUPPORTED_LOCALES) {
    await expect(lead.getByText(locales[locale], { exact: true })).toBeAttached()
  }
  await expect(lead).toContainText(LEAD_DATE)

  await lead.getByRole("button", { name: /^Actions for / }).click()
  await expect(page.getByRole("menuitem", { name: blogMessages.actions.view })).toHaveAttribute("href", `${ROUTES.BLOG.INDEX}/${LEAD}`)
})
