import type { ReactNode } from "react"

import { getRequest } from "@tanstack/react-start/server"
import { screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { RootProvider } from "fumadocs-ui/provider/tanstack"
import { IntlProvider } from "use-intl"
import { SEARCH_INDEXES } from "virtual:docs-search"
import { describe, expect, it, vi } from "vite-plus/test"

import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import { createContentIndexes } from "~/src/integrations/fumadocs/fumadocs.indexes"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { useFumadocsI18n } from "~/src/hooks/intl/use-fumadocs-i18n"

import { createContentDirectory, mdx } from "~/src/lib/testing/lib/content-directory"
import { fill } from "~/src/lib/testing/lib/fill"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { DocsSearchDialog } from "~/src/presentation/components/custom/docs/docs-search-dialog"

import englishFumadocs from "~/messages/en-US/fumadocs.json"
import polishFumadocs from "~/messages/pl-PL/fumadocs.json"

vi.mock(import("virtual:docs-search"), () => import("~/src/lib/testing/mocks/docs-search"))

const CONTENT = {
  [`${FUMADOCS.DOCS.DIRECTORY}/meta.en-US.json`]: JSON.stringify({ pages: ["install"], title: "Documentation" }),
  [`${FUMADOCS.DOCS.DIRECTORY}/meta.pl-PL.json`]: JSON.stringify({ pages: ["install"], title: "Dokumentacja" }),
  [`${FUMADOCS.DOCS.DIRECTORY}/install.en-US.mdx`]: mdx({
    body: "## Clone\n\nClone the starter and install dependencies.\n",
    frontmatter: { title: "Install" },
  }),
  [`${FUMADOCS.DOCS.DIRECTORY}/install.pl-PL.mdx`]: mdx({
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

const renderSearch = async (locale: I18n["locale"]) => {
  const { search } = await createContentIndexes({ root: createContentDirectory(CONTENT) })
  const exported = await search(locale)
  const fetchIndex = vi.fn<(_url: string) => Promise<Response>>((_url) => Promise.resolve(Response.json(exported)))
  vi.stubGlobal("fetch", fetchIndex)
  vi.mocked(getRequest).mockReturnValue(new Request(`http://127.0.0.1:3000/${locale}/docs/install`))
  renderWithRouter({
    router: createTestRouter({ path: `/${locale}/docs/install` }),
    ui: (
      <IntlProvider locale={locale} messages={getTestMessages(locale)} timeZone={I18N.DEFAULT_TIMEZONE}>
        <FumadocsRoot>
          <p>Documentation content</p>
        </FumadocsRoot>
      </IntlProvider>
    ),
  })

  return fetchIndex
}

describe(DocsSearchDialog, () => {
  it("downloads the page locale's index only when someone searches, and lists the pages and passages it finds", async () => {
    const user = userEvent.setup()
    const fetchIndex = await renderSearch(I18N.SUPPORTED_LOCALE.EN_US)

    await user.keyboard("{Control>}k{/Control}")
    const dialog = within(await screen.findByRole("dialog"))

    expect(fetchIndex).not.toHaveBeenCalled()

    await fill({ field: dialog.getByRole("combobox", { name: englishFumadocs.search.label }), text: "dependencies", user })

    await expect(dialog.findByRole("option", { name: /Install/u })).resolves.toBeInTheDocument()
    expect(dialog.getByRole("option", { name: /Clone the starter and install dependencies/u })).toBeInTheDocument()
    expect(fetchIndex).toHaveBeenCalledExactlyOnceWith(SEARCH_INDEXES[I18N.SUPPORTED_LOCALE.EN_US])
  })

  it("searches the Polish index on a Polish page", async () => {
    const user = userEvent.setup()
    const fetchIndex = await renderSearch(I18N.SUPPORTED_LOCALE.PL_PL)

    await user.keyboard("{Control>}k{/Control}")
    const dialog = within(await screen.findByRole("dialog"))
    await fill({ field: dialog.getByRole("combobox", { name: polishFumadocs.search.label }), text: "zależności", user })

    await expect(dialog.findByRole("option", { name: /Instalacja/u })).resolves.toBeInTheDocument()
    expect(fetchIndex).toHaveBeenCalledExactlyOnceWith(SEARCH_INDEXES[I18N.SUPPORTED_LOCALE.PL_PL])
  })
})
