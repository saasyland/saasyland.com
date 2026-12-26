import type { ReactNode } from "react"

import { getRequest } from "@tanstack/react-start/server"
import { screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { RootProvider } from "fumadocs-ui/provider/tanstack"
import { IntlProvider } from "use-intl"
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test"

import { DOCS_DIRECTORY } from "~/src/integrations/fumadocs/fumadocs.constants"
import { createContentIndexes } from "~/src/integrations/fumadocs/fumadocs.indexes"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { useFumadocsI18n } from "~/src/hooks/use-fumadocs-i18n"

import { createContentDirectory, mdx } from "~/src/lib/testing/lib/content-directory"
import { fill } from "~/src/lib/testing/lib/fill"
import { stubIdleObservers } from "~/src/lib/testing/lib/idle-observers"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/lib/render"

import { DocsSearchDialog } from "~/src/presentation/components/custom/docs/docs-search-dialog"

import englishFumadocs from "~/messages/en-US/fumadocs.json"
import polishFumadocs from "~/messages/pl-PL/fumadocs.json"

const { SEARCH_INDEXES } = vi.hoisted(() => ({
  SEARCH_INDEXES: {
    "de-DE": "/_build/search-index-de-DE-1.json",
    "en-US": "/_build/search-index-en-US-1.json",
    "es-ES": "/_build/search-index-es-ES-1.json",
    "fr-FR": "/_build/search-index-fr-FR-1.json",
    "it-IT": "/_build/search-index-it-IT-1.json",
    "ja-JP": "/_build/search-index-ja-JP-1.json",
    "pl-PL": "/_build/search-index-pl-PL-1.json",
    "pt-BR": "/_build/search-index-pt-BR-1.json",
    "uk-UA": "/_build/search-index-uk-UA-1.json",
  },
}))

vi.mock(import("virtual:docs-search"), () => ({ SEARCH_INDEXES }))

const CONTENT = {
  [`${DOCS_DIRECTORY}/meta.en-US.json`]: JSON.stringify({ pages: ["install"], title: "Documentation" }),
  [`${DOCS_DIRECTORY}/meta.pl-PL.json`]: JSON.stringify({ pages: ["install"], title: "Dokumentacja" }),
  [`${DOCS_DIRECTORY}/install.en-US.mdx`]: mdx({
    body: "## Clone\n\nClone the starter and install dependencies.\n",
    frontmatter: { title: "Install" },
  }),
  [`${DOCS_DIRECTORY}/install.pl-PL.mdx`]: mdx({
    body: "## Klonowanie\n\nSklonuj starter i zainstaluj zależności.\n",
    frontmatter: { title: "Instalacja" },
  }),
}

const FumadocsRoot = ({ children }: Readonly<{ children: ReactNode }>) => {
  const i18n = useFumadocsI18n()

  return (
    <RootProvider i18n={i18n} search={{ SearchDialog: DocsSearchDialog }} theme={{ enabled: false }}>
      {children}
    </RootProvider>
  )
}

const renderSearch = async (locale: SupportedLocale) => {
  const { search } = await createContentIndexes({ root: createContentDirectory(CONTENT) })
  const exported = await search(locale)
  const fetchIndex = vi.fn<(_url: string) => Promise<Response>>((_url) => Promise.resolve(Response.json(exported)))
  vi.stubGlobal("fetch", fetchIndex)
  vi.mocked(getRequest).mockReturnValue(new Request(`http://127.0.0.1:3000/${locale}/docs/install`))
  renderWithRouter({
    router: createTestRouter({ path: `/${locale}/docs/install` }),
    ui: (
      <IntlProvider locale={locale} messages={getTestMessages(locale)} timeZone="UTC">
        <FumadocsRoot>
          <p>Documentation content</p>
        </FumadocsRoot>
      </IntlProvider>
    ),
  })

  return fetchIndex
}

beforeEach(() => {
  stubIdleObservers()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

it("downloads the page locale's index only when someone searches, and lists the pages and passages it finds", async () => {
  const user = userEvent.setup()
  const fetchIndex = await renderSearch("en-US")

  await user.keyboard("{Control>}k{/Control}")
  const dialog = within(await screen.findByRole("dialog"))

  expect(fetchIndex).not.toHaveBeenCalled()

  await fill({ field: dialog.getByRole("combobox", { name: englishFumadocs.search.label }), text: "dependencies", user })

  await expect(dialog.findByRole("option", { name: /Install/u })).resolves.toBeInTheDocument()
  expect(dialog.getByRole("option", { name: /Clone the starter and install dependencies/u })).toBeInTheDocument()
  expect(fetchIndex).toHaveBeenCalledExactlyOnceWith(SEARCH_INDEXES["en-US"])
})

it("searches the Polish index on a Polish page", async () => {
  const user = userEvent.setup()
  const fetchIndex = await renderSearch("pl-PL")

  await user.keyboard("{Control>}k{/Control}")
  const dialog = within(await screen.findByRole("dialog"))
  await fill({ field: dialog.getByRole("combobox", { name: polishFumadocs.search.label }), text: "zależności", user })

  await expect(dialog.findByRole("option", { name: /Instalacja/u })).resolves.toBeInTheDocument()
  expect(fetchIndex).toHaveBeenCalledExactlyOnceWith(SEARCH_INDEXES["pl-PL"])
})
