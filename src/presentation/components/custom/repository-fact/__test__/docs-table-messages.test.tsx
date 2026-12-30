import type { ComponentProps } from "react"
import { prerender } from "react-dom/static"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { Nodes } from "mdast"
import { globSync, readFileSync } from "node:fs"
import { join } from "node:path"
import remarkMdx from "remark-mdx"
import remarkParse from "remark-parse"
import { unified } from "unified"
import { IntlProvider } from "use-intl"
import { describe, expect, it, vi } from "vite-plus/test"

import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import { getTestNamespace } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { combineMessages, pageNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { RepositoryTable } from "~/src/presentation/components/custom/repository-fact/repository-table"

import { getRouter } from "~/src/router"
import { ROUTES } from "~/src/routes"

const NAME = "name"
const FRONTMATTER = /^---\n.*?\n---\n/su
const INDEX_PAGE = /(?:^|\/)index$/u
const TABLE = /^<RepositoryTable\b/mu

const request = vi.hoisted((): { locale?: I18n["locale"] } => ({}))

vi.mock(import("~/src/integrations/use-intl/i18n.locale"), async (importOriginal) => ({
  ...(await importOriginal()),
  getCurrentLocale: () => request.locale ?? I18N.DEFAULT_LOCALE,
}))

const mdxParser = unified().use(remarkParse).use(remarkMdx)

const tableNames = (node: Nodes): ComponentProps<typeof RepositoryTable>["name"][] => {
  const attributes = node.type === "mdxJsxFlowElement" && node.name === RepositoryTable.name ? node.attributes : []
  const children = "children" in node ? node.children : []

  return [
    ...attributes.flatMap((attribute) =>
      attribute.type === "mdxJsxAttribute" && attribute.name === NAME ? [testingZodSchemas.docsTableName.parse(attribute.value)] : [],
    ),
    ...children.flatMap((child) => tableNames(child)),
  ]
}

const sourceOf = (file: string): string => readFileSync(join(FUMADOCS.DOCS.DIRECTORY, file), "utf8")

const pagesWithTables = (locale: I18n["locale"]): string[] =>
  globSync(`**/*.${locale}.mdx`, { cwd: FUMADOCS.DOCS.DIRECTORY }).filter((file) => TABLE.test(sourceOf(file)))

const docsPath = ({ file, locale }: { readonly file: string; readonly locale: I18n["locale"] }): string => {
  const page = file.replace(`.${locale}.mdx`, "").replace(INDEX_PAGE, "")

  return [ROUTES.DOCS.INDEX, page].filter(Boolean).join("/")
}

const router = getRouter()

const routeNamespaces = (pathname: string): readonly string[] => {
  const [routes] = router.getMatchedRoutes(pathname)

  return pageNamespaces(routes.map(({ options: { staticData = {} } }) => ({ staticData })))
}

const messageProblems = async ({
  locale,
  name,
  pathname,
}: {
  readonly locale: I18n["locale"]
  readonly name: ComponentProps<typeof RepositoryTable>["name"]
  readonly pathname: string
}) => {
  const problems: string[] = []
  const messages = combineMessages({
    files: routeNamespaces(pathname).map((namespace) => ({ messages: getTestNamespace({ locale, namespace }), namespace })),
  })

  await prerender(
    <QueryClientProvider client={new QueryClient()}>
      <IntlProvider
        locale={locale}
        messages={messages}
        onError={({ message }) => {
          problems.push(`${pathname}, table ${name}: ${message}`)
        }}
        timeZone={I18N.DEFAULT_TIMEZONE}
      >
        <RepositoryTable columns={[]} name={name} />
      </IntlProvider>
    </QueryClientProvider>,
  )

  return problems
}

describe.each(I18N.SUPPORTED_LOCALES)("the tables of the %s docs", (locale) => {
  it.each(pagesWithTables(locale))("prints the tables of %s with the messages that the page loads", async (file) => {
    request.locale = locale
    const tables = tableNames(mdxParser.parse(sourceOf(file).replace(FRONTMATTER, "")))
    const pathname = docsPath({ file, locale })
    const problems = await Promise.all(tables.map((name) => messageProblems({ locale, name, pathname })))

    expect(tables).not.toHaveLength(0)
    expect(problems.flat()).toStrictEqual([])
  })
})
