import type { JSX } from "react"

import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { SearchProvider, type SharedProps } from "fumadocs-ui/contexts/search"
import { IntlProvider } from "use-intl"
import { describe, expect, it } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { DocsFullSearchTrigger } from "~/src/presentation/components/custom/docs/docs-full-search-trigger"
import { DocsSearchTrigger } from "~/src/presentation/components/custom/docs/docs-search-trigger"

import fumadocsMessages from "~/messages/en-US/fumadocs.json"

const OPEN = "Search dialog open"
const CLOSED = "Search dialog closed"

const SearchDialogProbe = ({ open }: SharedProps): JSX.Element => <p>{open ? OPEN : CLOSED}</p>

const renderTrigger = (trigger: JSX.Element) =>
  render(
    <IntlProvider
      locale={I18N.SUPPORTED_LOCALE.EN_US}
      messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}
      timeZone={I18N.DEFAULT_TIMEZONE}
    >
      <SearchProvider SearchDialog={SearchDialogProbe}>{trigger}</SearchProvider>
    </IntlProvider>,
  )

describe(DocsSearchTrigger, () => {
  it("opens the search from the sidebar's field through the provider's state, which a dialog that mounts later still reads", async () => {
    renderTrigger(<DocsFullSearchTrigger />)
    const trigger = screen.getByRole("button", { name: new RegExp(`^${fumadocsMessages.search.label}`, "u") })

    expect(screen.getByText(CLOSED)).toBeInTheDocument()
    expect(trigger).toHaveAttribute("aria-expanded", "false")
    expect(trigger).toHaveAttribute("aria-haspopup", "dialog")
    expect(trigger.querySelectorAll("kbd")).toHaveLength(2)

    await userEvent.click(trigger)

    expect(screen.getByText(OPEN)).toBeInTheDocument()
    expect(trigger).toHaveAttribute("aria-expanded", "true")
  })

  it("opens the search from the phone toolbar's icon button, named for what it does", async () => {
    renderTrigger(<DocsSearchTrigger className="size-11" size="icon" />)
    const trigger = screen.getByRole("button", { name: fumadocsMessages.search.open })

    expect(trigger).toHaveClass("size-11")

    await userEvent.click(trigger)

    expect(screen.getByText(OPEN)).toBeInTheDocument()
  })
})
