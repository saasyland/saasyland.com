import type { JSX } from "react"

import { DocsLayout } from "@fumadocs/base-ui/layouts/docs"
import type { LinkItemType } from "@fumadocs/base-ui/layouts/shared"
import { RootProvider } from "@fumadocs/base-ui/provider/tanstack"
import { Outlet, createFileRoute } from "@tanstack/react-router"
import { useFumadocsLoader } from "fumadocs-core/source/client"
import { useTranslations } from "use-intl/react"
import { loadDocsIndex } from "virtual:content-indexes"

import { ThemeProvider } from "~/src/providers/theme-provider"

import { preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { useFumadocsI18n } from "~/src/hooks/use-fumadocs-i18n"

import { DOCS_CONTENT_ID } from "~/src/presentation/theme/layout"

import { DocsFramework } from "~/src/presentation/components/custom/docs/docs-framework"
import { DocsFullSearchTrigger } from "~/src/presentation/components/custom/docs/docs-full-search-trigger"
import { DocsPending } from "~/src/presentation/components/custom/docs/docs-pending"
import { DocsSearchDialog } from "~/src/presentation/components/custom/docs/docs-search-dialog"
import { DocsSearchTrigger } from "~/src/presentation/components/custom/docs/docs-search-trigger"
import { DocsToolbar } from "~/src/presentation/components/custom/docs/docs-toolbar"
import { Github } from "~/src/presentation/components/custom/icons/github"
import { LocaleSelect } from "~/src/presentation/components/custom/locale/locale-select"
import { Footer } from "~/src/presentation/components/custom/navigation/footer"
import { ThemeSwitch } from "~/src/presentation/components/custom/theme-switch"

import docsCss from "~/src/presentation/styles/docs.css?url"

import { APP_GITHUB_OWNER, APP_GITHUB_REPO, APP_GITHUB_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const LINKS: LinkItemType[] = [
  {
    children: (
      <a
        className="flex flex-col gap-1.5 rounded-md p-2 text-sm text-fd-foreground/80 transition-colors hover:bg-fd-accent hover:text-fd-accent-foreground"
        href={APP_GITHUB_URL}
        rel="noreferrer noopener"
        target="_blank"
      >
        <p className="flex items-center gap-2 truncate">
          <Github className="size-3.5" />
          {APP_GITHUB_OWNER}/{APP_GITHUB_REPO}
        </p>
      </a>
    ),
    type: "custom",
  },
]

const CONTAINER = {
  className:
    "mx-auto w-full max-w-site pt-header [--fd-banner-height:var(--spacing-header)] max-md:[--fd-header-height:--spacing(12)] md:px-10",
}

const THEME = { enabled: false }

const SEARCH = { SearchDialog: DocsSearchDialog }

const THEME_SWITCH = { enabled: false }

const SLOTS = { header: DocsToolbar, languageSelect: false, searchTrigger: { full: DocsFullSearchTrigger, sm: DocsSearchTrigger } } as const

const SIDEBAR = {
  className: "border-s [&_.rounded-lg]:rounded-md [&_kbd]:rounded-sm",
  collapsible: false,
  footer: (
    <div className="grid grid-rows-[repeat(2,--spacing(9))] gap-2">
      <LocaleSelect />
      <ThemeProvider>
        <ThemeSwitch />
      </ThemeProvider>
    </div>
  ),
}

const DocumentationLayout = (): JSX.Element => {
  const t = useTranslations("navigation.content")
  const i18n = useFumadocsI18n()

  const { tree } = useFumadocsLoader(Route.useLoaderData())

  const nav = { title: t("header.docs"), url: ROUTES.DOCS.INDEX }

  return (
    <>
      <RootProvider i18n={i18n} search={SEARCH} theme={THEME}>
        <DocsFramework>
          <DocsLayout
            containerProps={CONTAINER}
            links={LINKS}
            nav={nav}
            sidebar={SIDEBAR}
            slots={SLOTS}
            themeSwitch={THEME_SWITCH}
            tree={tree}
          >
            <Outlet />
          </DocsLayout>
        </DocsFramework>
      </RootProvider>
      <Footer />
    </>
  )
}

const NAMESPACES = ["auth.validations", "flow-features", "fumadocs", "stack", "stack.repository-facts"] as const

export const Route = createFileRoute("/_site/docs")({
  component: DocumentationLayout,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    const [{ tree }] = await Promise.all([
      loadDocsIndex(locale),
      preloadNamespaces({ locale, namespaces: NAMESPACES, queryClient: context.queryClient }),
    ])

    return { tree }
  },

  head: () => ({ links: [{ href: docsCss, rel: "stylesheet" }] }),
  pendingComponent: DocsPending,
  staticData: { contentId: DOCS_CONTENT_ID, namespaces: NAMESPACES },
})
