import { render, screen, within } from "@testing-library/react"
import { IntlProvider } from "use-intl"
import { describe, expect, it } from "vite-plus/test"

import { changelogPagePath } from "~/src/integrations/fumadocs/fumadocs.changelog-page"
import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ChangelogPager } from "~/src/presentation/components/custom/changelog/changelog-pager"

import pagerMessages from "~/messages/en-US/components.custom.changelog-pager.json"

const MANY_PAGES = 9
const MIDDLE_PAGE = 5

const renderPager = ({ page, pages }: { readonly page: number; readonly pages: number }) =>
  render(
    <IntlProvider locale={I18N.DEFAULT_LOCALE} messages={getTestMessages(I18N.DEFAULT_LOCALE)} timeZone={I18N.DEFAULT_TIMEZONE}>
      <ChangelogPager page={page} pages={pages} />
    </IntlProvider>,
  )

const pageLinks = (): (string | null)[] =>
  within(screen.getByRole("navigation", { name: pagerMessages.label }))
    .getAllByRole("link")
    .map((link) => link.textContent)

describe(ChangelogPager, () => {
  it("links every page of a short changelog by number from the first page, marks the current one and offers the older days", () => {
    renderPager({ page: FUMADOCS.CHANGELOG.FIRST_PAGE, pages: 3 })

    expect(pageLinks()).toStrictEqual(["1", "2", "3", pagerMessages.older])
    expect(screen.getByRole("link", { name: "Page 1" })).toHaveAttribute("aria-current", "page")
    expect(screen.getByRole("link", { name: "Page 1" })).toHaveAttribute("href", changelogPagePath(FUMADOCS.CHANGELOG.FIRST_PAGE))
    expect(screen.getByRole("link", { name: pagerMessages.older })).toHaveAttribute("href", changelogPagePath(2))
    expect(screen.queryByRole("link", { name: pagerMessages.newer })).not.toBeInTheDocument()
  })

  it("shows the first and last pages and the neighbours of the current one, with a gap for the pages between", () => {
    const { container } = renderPager({ page: MIDDLE_PAGE, pages: MANY_PAGES })

    expect(pageLinks()).toStrictEqual([pagerMessages.newer, "1", "4", "5", "6", "9", pagerMessages.older])
    expect(container.querySelectorAll('[data-slot="pagination-ellipsis"]')).toHaveLength(2)
    expect(screen.getByRole("link", { name: pagerMessages.newer })).toHaveAttribute("href", changelogPagePath(MIDDLE_PAGE - 1))
    expect(screen.getByRole("link", { name: pagerMessages.older })).toHaveAttribute("href", changelogPagePath(MIDDLE_PAGE + 1))
  })

  it("offers only newer days on the last page", () => {
    renderPager({ page: MANY_PAGES, pages: MANY_PAGES })

    expect(pageLinks()).toStrictEqual([pagerMessages.newer, "1", "8", "9"])
    expect(screen.queryByRole("link", { name: pagerMessages.older })).not.toBeInTheDocument()
  })
})
