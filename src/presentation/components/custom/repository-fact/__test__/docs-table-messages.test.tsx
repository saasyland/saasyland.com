import type { ComponentProps } from "react"
import { prerender } from "react-dom/static"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { globSync, readFileSync } from "node:fs"
import { join } from "node:path"
import remarkMdx from "remark-mdx"
import remarkParse from "remark-parse"
import { unified } from "unified"
import { IntlProvider } from "use-intl"
import { expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { DOCS_DIRECTORY } from "~/src/integrations/fumadocs/fumadocs.indexes"
import { getTestNamespace } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { ROOT_NAMESPACES } from "~/src/integrations/use-intl/i18n.messages"
import { buildMessageTree } from "~/src/integrations/use-intl/i18n.tree"

import { RepositoryTable } from "~/src/presentation/components/custom/repository-fact/repository-table"

import { getRouter } from "~/src/router"
import { ROUTES } from "~/src/routes"

type TableName = ComponentProps<typeof RepositoryTable>["name"]

const NAME = "name"
const FRONTMATTER = /^---\n.*?\n---\n/su
const INDEX_PAGE = /(?:^|\/)index$/u

const request = vi.hoisted(() => ({ locale: "" }))

vi.mock(import("~/src/integrations/use-intl/i18n.utils"), async (importOriginal) => ({
  ...(await importOriginal()),
  getCurrentLocale: () => I18N.SUPPORTED_LOCALES.find((locale) => locale === request.locale) ?? I18N.DEFAULT_LOCALE,
}))

const treeSchema = zod.object({ children: zod.array(zod.unknown()).default([]) })

const attributeSchema = zod.object({ name: zod.string(), value: zod.unknown() })

const tableSchema = zod.object({ attributes: zod.array(attributeSchema), name: zod.literal("RepositoryTable") })

const tableNameSchema = zod.custom<TableName>((name) => typeof name === "string")

const mdxParser = unified().use(remarkParse).use(remarkMdx)

const tableNames = (node: unknown): TableName[] => {
  const table = tableSchema.safeParse(node)
  const attributes = table.success ? table.data.attributes : []
  const { children } = treeSchema.parse(node)

  return [
    ...attributes.filter(({ name }) => name === NAME).map(({ value }) => tableNameSchema.parse(value)),
    ...children.flatMap((child) => tableNames(child)),
  ]
}

const tablesOf = (file: string): TableName[] => {
  const source = readFileSync(join(DOCS_DIRECTORY, file), "utf8")

  if (!source.includes("<RepositoryTable")) {
    return []
  }

  return tableNames(mdxParser.parse(source.replace(FRONTMATTER, "")))
}

const docsPath = ({ file, locale }: { readonly file: string; readonly locale: SupportedLocale }): string => {
  const page = file.replace(`.${locale}.mdx`, "").replace(INDEX_PAGE, "")

  return page.length > 0 ? `${ROUTES.DOCS.INDEX}/${page}` : ROUTES.DOCS.INDEX
}

const router = getRouter()

const routeNamespaces = (pathname: string): string[] => {
  const [routes] = router.getMatchedRoutes(pathname)

  return [...new Set([...ROOT_NAMESPACES, ...routes.flatMap((route) => route.options.staticData?.namespaces ?? [])])]
}

const messageProblems = async ({
  locale,
  name,
  pathname,
}: {
  readonly locale: SupportedLocale
  readonly name: TableName
  readonly pathname: string
}) => {
  const problems: string[] = []
  const messages = buildMessageTree(routeNamespaces(pathname).map((namespace) => [namespace, getTestNamespace({ locale, namespace })]))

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

it.each(I18N.SUPPORTED_LOCALES)("prints every table of the %s docs with the messages its page loads", async (locale) => {
  request.locale = locale
  const tables = globSync(`**/*.${locale}.mdx`, { cwd: DOCS_DIRECTORY }).flatMap((file) =>
    tablesOf(file).map((name) => ({ locale, name, pathname: docsPath({ file, locale }) })),
  )
  const problems = await Promise.all(tables.map((table) => messageProblems(table)))

  expect(tables).not.toHaveLength(0)
  expect([...new Set(problems.flat())]).toStrictEqual([])
})
