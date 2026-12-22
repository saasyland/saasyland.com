import { getRequest } from "@tanstack/react-start/server"
import { screen } from "@testing-library/react"
import { IntlProvider } from "use-intl"
import { expect, it, vi } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"
import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"

import { formattedText, getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { DOCS_PAGE_ASSISTANTS_ID } from "~/src/modules/_core/constants/element-ids"

import { DocsPageActions } from "~/src/presentation/components/custom/docs/docs-page-actions"

import germanMessages from "~/messages/de-DE/fumadocs.json"
import { APP_URL } from "~/src/presentation/branding"

const GERMAN = "de-DE"
const PAGE = "/docs/getting-started/installation"
const MARKDOWN = `/${GERMAN}${PAGE}.md`

const renderActions = async () => {
  vi.mocked(getRequest).mockReturnValue(new Request(`http://127.0.0.1:3000/${GERMAN}${PAGE}`))
  renderWithRouter({
    router: createTestRouter({ path: `/${GERMAN}${PAGE}` }),
    ui: (
      <IntlProvider locale={GERMAN} messages={getTestMessages(GERMAN)} timeZone="UTC">
        <DocsPageActions />
      </IntlProvider>
    ),
  })
  await screen.findByRole("link", { name: germanMessages.page.viewAsMarkdown })
}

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
  const menu = document.querySelector(`#${DOCS_PAGE_ASSISTANTS_ID}`)

  expect(open).toHaveAttribute("popovertarget", DOCS_PAGE_ASSISTANTS_ID)
  expect(menu).toHaveAttribute("popover", "auto")
  expect(menu).toContainElement(screen.getByRole("link", { hidden: true, name: germanMessages.page.openInChatGpt }))
  expect(menu).toContainElement(screen.getByRole("link", { hidden: true, name: germanMessages.page.openInClaude }))
  expect(menu).not.toContainElement(screen.getByRole("link", { name: germanMessages.page.viewAsMarkdown }))
  expect(screen.queryByRole("link", { name: germanMessages.page.openInClaude })).not.toBeInTheDocument()
})
