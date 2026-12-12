import { getRequest } from "@tanstack/react-start/server"
import { screen } from "@testing-library/react"
import { IntlProvider } from "use-intl"
import { expect, it, vi } from "vite-plus/test"

import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { DocsPageActions } from "~/src/presentation/components/custom/docs-page-actions"

import germanMessages from "~/messages/de-DE/fumadocs.json"
import { APP_URL } from "~/src/presentation/branding"

const GERMAN = "de-DE"
const PAGE = "/docs/getting-started/installation"
const MARKDOWN = `/${GERMAN}${PAGE}.md`

const renderActions = async () => {
  vi.mocked(getRequest).mockReturnValue(new Request(`http://127.0.0.1:3000/${GERMAN}${PAGE}`))
  renderWithRouter(
    <IntlProvider locale={GERMAN} messages={getTestMessages(GERMAN)} timeZone="UTC">
      <DocsPageActions />
    </IntlProvider>,
    { router: createTestRouter(`/${GERMAN}${PAGE}`) },
  )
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
  const link = screen.getByRole("link", { name })
  const target = new URL(link.getAttribute("href") ?? "")

  expect(`${target.origin}${target.pathname}`).toBe(url)
  expect(target.searchParams.get("q")).toBe(germanMessages.page.prompt.replace("{url}", `${APP_URL}${MARKDOWN}`))
  expect(link).toHaveAttribute("target", "_blank")
  expect(link).toHaveAttribute("rel", "noopener nofollow")
})
