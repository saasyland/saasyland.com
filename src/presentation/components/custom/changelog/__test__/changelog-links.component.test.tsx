import type { ComponentProps } from "react"

import { render, screen } from "@testing-library/react"
import { IntlProvider } from "use-intl"
import { describe, expect, it } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

import { ChangelogDays } from "~/src/presentation/components/custom/changelog/changelog-days"
import { ChangelogLinks } from "~/src/presentation/components/custom/changelog/changelog-links"

import { APP_GITHUB_URL } from "~/src/presentation/branding"

const PULL_REQUEST = "257"
const COMMIT = "0b9a1b9865859643bedbbb41c3f26b3ff6a1eede"
const SHORT_COMMIT = "0b9a1b9"
const RELEASE = "v2026.11.20.15"

const renderLinks = ({
  locale = I18N.DEFAULT_LOCALE,
  props,
}: {
  readonly locale?: I18n["locale"]
  readonly props: ComponentProps<typeof ChangelogLinks>
}) =>
  render(
    <IntlProvider locale={locale} messages={getTestMessages(locale)} timeZone={I18N.DEFAULT_TIMEZONE}>
      <ChangelogLinks {...props} />
    </IntlProvider>,
  )

describe(ChangelogLinks, () => {
  it("links an entry to the pull request it came from, named for screen readers", () => {
    renderLinks({ props: { pullRequest: PULL_REQUEST } })

    const link = screen.getByRole("link", { name: `Pull request #${PULL_REQUEST}` })

    expect(link).toHaveAttribute("href", `${APP_GITHUB_URL}/pull/${PULL_REQUEST}`)
    expect(link).toHaveTextContent(`#${PULL_REQUEST}`)
  })

  it("links an entry that reached main without a pull request to its commit, shown by its short hash", () => {
    renderLinks({ props: { commit: COMMIT } })

    const link = screen.getByRole("link", { name: `Commit ${SHORT_COMMIT}` })

    expect(link).toHaveAttribute("href", `${APP_GITHUB_URL}/commit/${COMMIT}`)
    expect(link).toHaveTextContent(SHORT_COMMIT)
  })

  it("links a released entry to the release that first shipped it as well", () => {
    renderLinks({ props: { pullRequest: PULL_REQUEST, release: RELEASE } })

    const release = screen.getByRole("link", { name: `Release ${RELEASE}` })

    expect(release).toHaveAttribute("href", `${APP_GITHUB_URL}/releases/tag/${RELEASE}`)
    expect(release).toHaveTextContent(RELEASE)
    expect(screen.getAllByRole("link")).toHaveLength(2)
  })

  it.each(I18N.SUPPORTED_LOCALES)("names the links in %s with the text they show", (locale) => {
    renderLinks({ locale, props: { pullRequest: PULL_REQUEST, release: RELEASE } })
    renderLinks({ locale, props: { commit: COMMIT } })

    const [pullRequest, release, commit] = screen.getAllByRole("link")

    expect(pullRequest?.getAttribute("aria-label")).toContain(`#${PULL_REQUEST}`)
    expect(release?.getAttribute("aria-label")).toContain(RELEASE)
    expect(commit?.getAttribute("aria-label")).toContain(SHORT_COMMIT)
  })

  it("renders each link bare, with only its address and its name, and leaves the styling to the list of days around it", () => {
    render(
      <IntlProvider locale={I18N.DEFAULT_LOCALE} messages={getTestMessages(I18N.DEFAULT_LOCALE)} timeZone={I18N.DEFAULT_TIMEZONE}>
        <ChangelogDays>
          <ul>
            <li>
              Changed. <ChangelogLinks pullRequest={PULL_REQUEST} release={RELEASE} />
            </li>
          </ul>
        </ChangelogDays>
      </IntlProvider>,
    )

    for (const link of screen.getAllByRole("link")) {
      expect(link.getAttributeNames().toSorted(codeUnitOrder)).toStrictEqual(["aria-label", "href"])
    }

    expect(screen.getByRole("list").parentElement?.className).toContain("[&_li>a[aria-label]]:text-muted-foreground")
  })
})
