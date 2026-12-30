import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider } from "use-intl"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { controlTimers, passTime } from "~/src/lib/testing/lib/clock"

import { MDX_HEADINGS } from "~/src/presentation/components/custom/mdx/mdx-headings"

import fumadocsMessages from "~/messages/en-US/fumadocs.json"

const CONFIRMATION_MS = 2000

const { h2: Heading2, h3: Heading3 } = MDX_HEADINGS

const renderHeadings = () =>
  render(
    <IntlProvider
      locale={I18N.SUPPORTED_LOCALE.EN_US}
      messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}
      timeZone={I18N.DEFAULT_TIMEZONE}
    >
      <Heading2 id="install">Install the kit</Heading2>
      <Heading3>Without an anchor</Heading3>
    </IntlProvider>,
  )

afterEach(() => {
  Reflect.deleteProperty(navigator, "clipboard")
  globalThis.location.hash = ""
})

describe("the headings of an MDX page", () => {
  it.each(Object.entries(MDX_HEADINGS))("renders %s as that heading level", (level, Heading) => {
    render(
      <IntlProvider
        locale={I18N.SUPPORTED_LOCALE.EN_US}
        messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}
        timeZone={I18N.DEFAULT_TIMEZONE}
      >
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
    controlTimers()
    const writeText = vi.fn<() => Promise<void>>(() => Promise.resolve())
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } })
    renderHeadings()

    await userEvent.click(screen.getByRole("link", { name: fumadocsMessages.copy.link }))

    expect(writeText).toHaveBeenCalledExactlyOnceWith(`${globalThis.location.origin}${globalThis.location.pathname}#install`)
    expect(globalThis.location.hash).toBe("#install")
    await expect(screen.findByRole("link", { name: fumadocsMessages.copy.linkCopied })).resolves.toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(/^Install the kit$/u)

    await passTime(CONFIRMATION_MS)

    expect(screen.getByRole("link", { name: fumadocsMessages.copy.link })).toBeInTheDocument()
  })

  it("still leads to the heading when the browser refuses the clipboard, and does not say that it copied", async () => {
    const writeText = vi.fn<() => Promise<void>>(() => Promise.reject(new DOMException("Refused", "NotAllowedError")))
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } })
    renderHeadings()

    await userEvent.click(screen.getByRole("link", { name: fumadocsMessages.copy.link }))

    expect(writeText).toHaveBeenCalledOnce()
    expect(globalThis.location.hash).toBe("#install")
    expect(screen.queryByRole("link", { name: fumadocsMessages.copy.linkCopied })).not.toBeInTheDocument()
  })
})
