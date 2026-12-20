import type { JSX } from "react"

import { SearchProvider, type SharedProps } from "@fumadocs/base-ui/contexts/search"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider } from "use-intl"
import { expect, it } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { DocsFullSearchTrigger } from "~/src/presentation/components/custom/docs/docs-full-search-trigger"
import { DocsSearchTrigger } from "~/src/presentation/components/custom/docs/docs-search-trigger"

import fumadocsMessages from "~/messages/en-US/fumadocs.json"

const OPEN = "Search dialog open"
const CLOSED = "Search dialog closed"

const SearchDialogProbe = ({ open }: SharedProps): JSX.Element => <p>{open ? OPEN : CLOSED}</p>

const renderTrigger = (trigger: JSX.Element) =>
  render(
    <IntlProvider locale="en-US" messages={getTestMessages("en-US")} timeZone="UTC">
      <SearchProvider SearchDialog={SearchDialogProbe}>{trigger}</SearchProvider>
    </IntlProvider>,
  )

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
