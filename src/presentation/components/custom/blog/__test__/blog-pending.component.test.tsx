import { render } from "@testing-library/react"
import { IntlProvider } from "use-intl"
import { describe, expect, it } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { BLOG } from "~/src/modules/_core/constants/blog"

import { busyMarkup, markupOf } from "~/src/lib/testing/lib/skeleton"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { AuthorPending } from "~/src/presentation/components/custom/blog/author-pending"
import { BlogArchivePending } from "~/src/presentation/components/custom/blog/blog-archive-pending"
import { BlogIndexPending } from "~/src/presentation/components/custom/blog/blog-index-pending"
import { BlogPending } from "~/src/presentation/components/custom/blog/blog-pending"
import { BlogPostPending } from "~/src/presentation/components/custom/blog/blog-post-pending"

import { ROUTES } from "~/src/routes"

describe("path-aware skeletons", () => {
  it.each([
    [ROUTES.BLOG.INDEX, BlogIndexPending],
    ["/ja-JP/blog", BlogIndexPending],
    ["/blog/page/2", BlogArchivePending],
    ["/pl-PL/blog/page/3", BlogArchivePending],
    ["/blog/saasy-land-release", BlogPostPending],
  ])("renders the skeleton of the page at %s", (path, Page) => {
    const page = markupOf(<Page />)
    const { container } = renderWithRouter({
      router: createTestRouter({ path }),
      ui: (
        <IntlProvider locale={I18N.DEFAULT_LOCALE} messages={getTestMessages(I18N.DEFAULT_LOCALE)} timeZone={I18N.DEFAULT_TIMEZONE}>
          <BlogPending />
        </IntlProvider>
      ),
    })

    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
    expect(busyMarkup(container)).toBe(page)
  })
})

describe("the author page skeleton", () => {
  it("mirrors the author's introduction and the list of posts", () => {
    const { container } = render(<AuthorPending />)

    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
    expect(container.querySelectorAll(".rounded-full")).toHaveLength(1)
    expect(container.querySelectorAll(".size-4")).toHaveLength(Object.values(BLOG.AUTHOR_PROFILE).length)
  })
})
