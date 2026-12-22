import { act, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider } from "use-intl"
import { afterEach, expect, it, vi } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { MDX_HEADINGS } from "~/src/presentation/components/custom/mdx/mdx-headings"

import fumadocsMessages from "~/messages/en-US/fumadocs.json"

const CONFIRMATION_MS = 1500

const { h2: H2, h3: H3 } = MDX_HEADINGS

const renderHeadings = () =>
  render(
    <IntlProvider locale="en-US" messages={getTestMessages("en-US")} timeZone="UTC">
      <H2 id="install">Install the kit</H2>
      <H3>Without an anchor</H3>
    </IntlProvider>,
  )

afterEach(() => {
  vi.useRealTimers()
  Reflect.deleteProperty(navigator, "clipboard")
  globalThis.location.hash = ""
})

it.each(Object.entries(MDX_HEADINGS))("renders %s as that heading level", (level, Heading) => {
  render(
    <IntlProvider locale="en-US" messages={getTestMessages("en-US")} timeZone="UTC">
      <Heading id="section">Section</Heading>
    </IntlProvider>,
  )

  expect(screen.getByRole("heading", { name: "Section" }).tagName).toBe(level.toUpperCase())
})

it("names a heading and fills its text with the heading alone, its copy link beside the words but outside them, both plain links to its anchor", () => {
  renderHeadings()
  const heading = screen.getByRole("heading", { level: 2, name: "Install the kit" })

  expect(heading).toHaveTextContent(/^Install the kit$/u)
  expect(heading).toHaveAttribute("id", "install")
  expect(screen.getByRole("link", { name: "Install the kit" })).toHaveAttribute("href", "#install")
  expect(screen.getByRole("link", { name: fumadocsMessages.copy.link })).toHaveAttribute("href", "#install")
  expect(screen.getByRole("link", { name: fumadocsMessages.copy.link })).not.toHaveAttribute("class")
  expect(screen.queryByRole("button")).not.toBeInTheDocument()
  expect(within(screen.getByRole("heading", { level: 3, name: "Without an anchor" })).queryByRole("link")).not.toBeInTheDocument()
})

it("copies the address of the heading as its link leads there, and says so until the confirmation ends", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const writeText = vi.fn<() => Promise<void>>(() => Promise.resolve())
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } })
  renderHeadings()

  await userEvent.click(screen.getByRole("link", { name: fumadocsMessages.copy.link }))

  expect(writeText).toHaveBeenCalledExactlyOnceWith(`${globalThis.location.origin}${globalThis.location.pathname}#install`)
  expect(globalThis.location.hash).toBe("#install")
  await expect(screen.findByRole("link", { name: fumadocsMessages.copy.linkCopied })).resolves.toBeInTheDocument()
  expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(/^Install the kit$/u)

  act(() => {
    vi.advanceTimersByTime(CONFIRMATION_MS)
  })

  expect(screen.getByRole("link", { name: fumadocsMessages.copy.link })).toBeInTheDocument()
})
