import { getRequest } from "@tanstack/react-start/server"
import { screen } from "@testing-library/react"
import { IntlProvider } from "use-intl"
import { describe, expect, it, vi } from "vite-plus/test"

import { formattedText, getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"

import { present } from "~/src/lib/testing/lib/present"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { DocsPageActions } from "~/src/presentation/components/custom/docs/docs-page-actions"

import germanMessages from "~/messages/de-DE/fumadocs.json"
import { APP_URL } from "~/src/presentation/branding"

const GERMAN = I18N.SUPPORTED_LOCALE.DE_DE
const PAGE = "/docs/getting-started/installation"
const MARKDOWN = `/${GERMAN}${PAGE}.md`

const renderActions = async () => {
  vi.mocked(getRequest).mockReturnValue(new Request(`http://127.0.0.1:3000/${GERMAN}${PAGE}`))
  renderWithRouter({
    router: createTestRouter({ path: `/${GERMAN}${PAGE}` }),
    ui: (
      <IntlProvider locale={GERMAN} messages={getTestMessages(GERMAN)} timeZone={I18N.DEFAULT_TIMEZONE}>
        <DocsPageActions />
      </IntlProvider>
    ),
  })
  await screen.findByRole("link", { name: germanMessages.page.viewAsMarkdown })
}

describe(DocsPageActions, () => {
  it("links the page's Markdown file in the reader's language", async () => {
    await renderActions()

    expect(screen.getByRole("link", { name: germanMessages.page.viewAsMarkdown })).toHaveAttribute("href", MARKDOWN)
  })

  it.each([
    { name: germanMessages.page.openInChatGpt, url: "https://chatgpt.com/" },
    { name: germanMessages.page.openInClaude, url: "https://claude.ai/new" },
  ])("opens $url in a new tab with a prompt in the reader's language that names the Markdown file", async ({ name, url }) => {
    await renderActions()
    const link = screen.getByRole("link", { hidden: true, name })
    const target = new URL(present(link.getAttribute("href")))

    expect(`${target.origin}${target.pathname}`).toBe(url)
    expect(target.searchParams.get("q")).toBe(
      formattedText({ message: germanMessages.page.prompt, values: { url: `${APP_URL}${MARKDOWN}` } }),
    )
    expect(link).toHaveAttribute("target", "_blank")
    expect(link).toHaveAttribute("rel", "noopener nofollow")
  })

  it("lists the assistants in a closed native popover that its Open button toggles, so the menu opens before hydration", async () => {
    await renderActions()
    const open = screen.getByRole("button", { name: germanMessages.page.open })
    const menu = document.querySelector(`#${ELEMENT_IDS.DOCS_PAGE_ASSISTANTS}`)

    expect(open).toHaveAttribute("popovertarget", ELEMENT_IDS.DOCS_PAGE_ASSISTANTS)
    expect(menu).toHaveAttribute("popover", "auto")
    expect(menu).toContainElement(screen.getByRole("link", { hidden: true, name: germanMessages.page.openInChatGpt }))
    expect(menu).toContainElement(screen.getByRole("link", { hidden: true, name: germanMessages.page.openInClaude }))
    expect(menu).not.toContainElement(screen.getByRole("link", { name: germanMessages.page.viewAsMarkdown }))
    expect(screen.queryByRole("link", { name: germanMessages.page.openInClaude })).not.toBeInTheDocument()
  })
})
