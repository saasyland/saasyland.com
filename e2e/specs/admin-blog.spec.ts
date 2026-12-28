import { frontmatter } from "fumadocs-core/content/md/frontmatter"
import { globSync, readFileSync } from "node:fs"
import { basename } from "node:path"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { BLOG } from "~/src/modules/_core/constants/blog"

import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { expect, signInAsAdmin, test } from "~/e2e/fixtures/auth"
import { expectViewInAddress, filterByText, gridOf, showLargestPage } from "~/e2e/fixtures/data-grid"
import locales from "~/messages/en-US/locales.json" with { type: "json" }
import blogMessages from "~/messages/en-US/pages.admin.blog.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const [LEAD] = BLOG.FEATURED_POSTS
const ENGLISH_POST = ".en-US.mdx"

const readPost = (file: string) => e2eZodSchemas.blogPost.parse(frontmatter(readFileSync(file, "utf8")).data)

const PUBLISHED_SLUGS = globSync(`content/blog/*${ENGLISH_POST}`)
  .filter((file) => readPost(file).published)
  .map((file) => basename(file, ENGLISH_POST))

const LEAD_DATE = new Intl.DateTimeFormat(I18N.DEFAULT_LOCALE, I18N.FORMATS.dateTime.calendarDate).format(
  readPost(`content/blog/${LEAD}${ENGLISH_POST}`).date,
)

test("the blog list shows every published post with the languages it is written in, its dates and a link to it on the site", async ({
  appPage,
  page,
}) => {
  await signInAsAdmin(page)
  await appPage.open(ROUTES.ADMIN.BLOG.INDEX)
  const grid = gridOf({ label: blogMessages.title, page })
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

  await lead.getByRole("button", { name: /^Actions for /u }).click()
  await expect(page.getByRole("menuitem", { name: blogMessages.actions.view })).toHaveAttribute("href", `${ROUTES.BLOG.INDEX}/${LEAD}`)
})

test("the blog posts table keeps its filter, sorting and page in the address", async ({ appPage, page }) => {
  const { headers } = blogMessages.table
  await signInAsAdmin(page)
  await expectViewInAddress({
    appPage,
    filter: (grid) => filterByText({ column: headers.post, grid, text: "the" }),
    label: blogMessages.title,
    page,
    path: ROUTES.ADMIN.BLOG.INDEX,
    sortedColumn: headers.post,
  })
})
