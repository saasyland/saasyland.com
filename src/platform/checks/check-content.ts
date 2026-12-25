import { frontmatter } from "fumadocs-core/content/md/frontmatter"
import { existsSync, readFileSync, readdirSync } from "node:fs"
import { join, relative } from "node:path"
import process from "node:process"
import { isDeepStrictEqual } from "node:util"
import * as zod from "zod"

import { FAILURE_EXIT_CODE, runProgram } from "~/src/platform/executables"
import { appHostsForMode } from "~/src/platform/hosts"
import { formOfAddressProblems } from "~/src/platform/translations/forms-of-address"
import { noBreakSpaceProblems, percentSpaceProblems, productNameSpaceProblems } from "~/src/platform/translations/no-break-spaces"
import { packageVersionProblems } from "~/src/platform/translations/package-versions"

import { CHANGELOG_DIRECTORY, ENTRY_KEY } from "~/src/integrations/fumadocs/fumadocs.constants"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { canonicalizePathname, deLocalizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { ROUTE_PATHS } from "~/src/modules/_core/constants/route-paths"

import { BLOG_TAG } from "~/src/data/blog"

import { postMdxProblems } from "~/src/lib/blog-mdx"
import { entryItems, pullRequestOf } from "~/src/lib/changelog"
import { type TagGrammar, jsxTags, textOutsideJsxTags } from "~/src/lib/jsx-tags"
import { buildTitle, sharedSnippetProblems, snippetLengthProblems, untranslatedSnippetProblems } from "~/src/lib/seo"
import { codeUnitOrder } from "~/src/lib/sort-order"

import { APP_DOMAIN } from "~/src/presentation/branding"

const MIN_ENGLISH_PROSE_WORDS = 7

const CONTENT_DIR = "content"
const SOURCE_MDX_SUFFIX = `.${I18N.DEFAULT_LOCALE}.mdx`
const SOURCE_META_SUFFIX = `.${I18N.DEFAULT_LOCALE}.json`
const TRANSLATED_FIELDS = ["title", "description", "excerpt", "metaTitle", "metaDescription", "imageAlt", "unreleased"]
const TITLE_FIELDS = ["title", "metaTitle"]
const DATE_FIELDS = ["date", "updated"] as const
const CHANGELOG_PREFIX = `${relative(CONTENT_DIR, CHANGELOG_DIRECTORY)}/`

const CODE_BLOCK_PATTERN = /^(?<fence>`{3,}(?!`)|~{3,}(?!~))[^\n]*\n[\s\S]*?^\k<fence>[^\S\n]*$/gmu
const TRANSLATION_MARKER_PATTERN = /ZXQ\d+QXZ|<ph\d+|▁|\{"translation":/u
const ESCAPED_BRACE_PATTERN = /\\[{}]/gu
const BRACE_PATTERN = /[{}]/u
const QUOTED_SOURCE_PATTERN = /^(?<fence>`{3,}(?!`))[^\n]*\btitle="(?<path>[^"]+)"[^\n]*\n(?<code>[\s\S]*?)^\k<fence>[^\S\n]*$/gmu
const TABLE_ROW_PATTERN = /^\|(?<cells>.*)\|[ \t]*$/gmu
const INLINE_CODE_PATTERN = /`(?<code>[^`\n]+)`/gu
const COMPONENT_TAG: TagGrammar = { attribute: /\s+[A-Za-z-]+(?:=(?:"[^"]*"|\{[^}]*\}))?/uy, opening: /<[A-Z][A-Za-z]*/uy }
const STRING_PROP_PATTERN = /(?<![A-Za-z-])(?<name>[A-Za-z-]+)="[^"]*"/gu
const LINK_PATTERN = /\]\((?<href>[^)#\s]+)/gu
const BARE_URL_PATTERN = /(?<!\]\()(?<!["'=[])https?:\/\/[^\s<]+/gu
const NON_ASCII_PATTERN = /\P{ASCII}/u
const INTERNAL_LINK_PATTERN = /(?:\]\(|\bhref=")(?<path>\/(?!\/)[^)"\s?#]*)/gu
const REDIRECTED_ENDING_PATTERN = /(?:\/index)?(?:\.html)?\/?$/u
const HOST_PATTERN = /\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?\b|\b(?:localhost|127\.0\.0\.1):\d+\b/gu
const LOCAL_HOST_PATTERN = /^(?:localhost|127\.0\.0\.1):/u
const ROUTES_PREFIX = /^ROUTES\./u
const ROUTE_KEY_SEPARATOR = "."
const ROUTE_WILDCARD = "/*"
const DOCS_PREFIX = "docs/"
const BLOG_PREFIX = "blog/"
const TABLE_DELIMITER_PATTERN = /^\|[ :|-]*\|[ \t]*$/gmu
const LINE_BREAK_PATTERN = /(?<![ \t])[ \t]*\n[ \t]*/gu
const NAVIGATION_SEPARATOR_PATTERN = /^---.+---$/u
const NAVIGATION_SEPARATOR = "---"

const frontmatterSchema = zod.record(zod.string(), zod.unknown())
const packageSchema = zod.object({ scripts: zod.record(zod.string(), zod.string()) })
const metaSchema = zod.object({ pages: zod.array(zod.string()).default([]) })
const datesSchema = zod.object({ date: zod.string().optional(), updated: zod.string().optional() })
const snippetSchema = zod.object({
  description: zod.string().optional(),
  metaDescription: zod.string().optional(),
  metaTitle: zod.string().optional(),
  tags: zod.array(zod.string()).default([]),
  title: zod.string(),
})
const codeGroupsSchema = zod.object({ code: zod.string() })
const propGroupsSchema = zod.object({ name: zod.string() })
const linkGroupsSchema = zod.object({ href: zod.string() })
const pathGroupsSchema = zod.object({ path: zod.string() })
const rowGroupsSchema = zod.object({ cells: zod.string() })
const quotedSourceGroupsSchema = zod.object({ code: zod.string(), path: zod.string() })

interface Translation {
  readonly label: string
  readonly locale: SupportedLocale
  readonly source: string
  readonly target: string
}

const listFiles = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? listFiles(join(directory, entry.name)) : [join(directory, entry.name)],
  )

const codeBlocks = (source: string): string[] =>
  [...source.matchAll(CODE_BLOCK_PATTERN)].map(([code]) => code.replaceAll(/^[ \t]*\/\/[^\n]*$/gmu, ""))

const readFrontmatter = (source: string): Record<string, unknown> => {
  const { data, matter } = frontmatter(source)

  if (matter.length === 0) {
    throw new Error("Missing MDX frontmatter")
  }

  return frontmatterSchema.parse(data)
}

const proseOf = (source: string): string => frontmatter(source).content.replaceAll(CODE_BLOCK_PATTERN, "")

const isEnglishProse = (text: string): boolean =>
  (text.match(/\p{L}+/gu)?.length ?? 0) >= MIN_ENGLISH_PROSE_WORDS &&
  /\b(?:the|your|you|this|that|with|from|for|and|will|our|how)\b/iu.test(text)

const proseParagraphs = (source: string): string[] =>
  proseOf(source)
    .split(/\n\s*\n/u)
    .map((paragraph) => paragraph.trim().replaceAll(/\s+/gu, " "))
    .filter((paragraph) => !/^(?:import |export |<)/u.test(paragraph) && isEnglishProse(paragraph))

const packageManifest: unknown = JSON.parse(readFileSync("package.json", "utf8"))
const packageScripts = new Set(Object.keys(packageSchema.parse(packageManifest).scripts))
const appHosts = new Set(Object.values(ENVIRONMENT).flatMap((mode) => appHostsForMode(mode)))
const inlineCode = (text: string): string[] =>
  [...text.matchAll(INLINE_CODE_PATTERN)].map(({ groups }) => codeGroupsSchema.parse(groups).code)

const proseWithoutCode = (source: string): string => proseOf(source).replaceAll(INLINE_CODE_PATTERN, "")

const untranslatedProps = (props: string): string[] =>
  [...props.matchAll(STRING_PROP_PATTERN)]
    .filter(({ groups }) => !TRANSLATED_FIELDS.includes(propGroupsSchema.parse(groups).name))
    .map(([prop]) => prop)
    .toSorted(codeUnitOrder)

const componentsOf = (source: string): string[] =>
  jsxTags({ grammar: COMPONENT_TAG, text: proseWithoutCode(source) }).map(
    ({ attributes, opening }) => `${[opening, ...untranslatedProps(attributes)].join(" ")}>`,
  )

const linksOf = (source: string): string[] =>
  [...proseWithoutCode(source).matchAll(LINK_PATTERN)].map(({ groups }) => linkGroupsSchema.parse(groups).href)

const canonicalPath = (path: string): string => {
  const kept = path.replace(REDIRECTED_ENDING_PATTERN, "")

  return deLocalizePathname(canonicalizePathname(kept === "" ? "/" : kept))
}

const linkProblems = ({ label, target }: Translation): string[] => {
  const paths = new Set(
    [...proseWithoutCode(target).matchAll(INTERNAL_LINK_PATTERN)].map(({ groups }) => pathGroupsSchema.parse(groups).path),
  )

  return [...paths]
    .filter((path) => canonicalPath(path) !== path)
    .map(
      (path) =>
        `${label} links to ${path} instead of ${canonicalPath(path)}, which the site serves without a redirect in the reader's locale`,
    )
}

const inlineCodeOf = (source: string): string[] => inlineCode(proseOf(source)).map((code) => `\`${code}\``)

const bareUrlProblems = ({ label, target }: Translation): string[] =>
  (proseWithoutCode(target).match(BARE_URL_PATTERN) ?? [])
    .filter((url) => NON_ASCII_PATTERN.test(url))
    .map((url) => `${label} has a bare URL that runs into the text after it, so the link takes that text too: ${url}`)

const tableRows = (source: string): string[][] =>
  [...source.matchAll(TABLE_ROW_PATTERN)].map(({ groups }) =>
    rowGroupsSchema
      .parse(groups)
      .cells.split("|")
      .map((cell) => cell.trim()),
  )

const firstColumnCode = (source: string): Set<string> => new Set(tableRows(source).flatMap(([firstCell = ""]) => inlineCode(firstCell)))

const undocumented = ({ documented, expected, label }: { documented: Set<string>; expected: Set<string>; label: string }): string[] =>
  [...expected].filter((name) => !documented.has(name)).map((name) => `${label} does not list ${name}`)

const isExcerpt = ({ code, path }: zod.infer<typeof quotedSourceGroupsSchema>): boolean =>
  existsSync(path) && readFileSync(path, "utf8").includes(code)

const quotedSourceProblems = ({ label, target }: Translation): string[] =>
  [...target.matchAll(QUOTED_SOURCE_PATTERN)]
    .map(({ groups }) => quotedSourceGroupsSchema.parse(groups))
    .filter((quote) => !isExcerpt(quote))
    .map(({ path }) => `A code block in ${label} is not an excerpt of ${path}`)

const hostProblems = ({ label, target }: Translation): string[] =>
  [...new Set(target.match(HOST_PATTERN))]
    .filter((host) => (LOCAL_HOST_PATTERN.test(host) || host.endsWith(`.${APP_DOMAIN}`)) && !appHosts.has(host))
    .map((host) => `${label} names ${host}, which appHostsForMode allows in no mode`)

const isDocumentedRoute = ({ documented, name }: { readonly documented: ReadonlySet<string>; readonly name: string }): boolean =>
  name.split(ROUTE_KEY_SEPARATOR).some((_, index, keys) => documented.has(keys.slice(0, index + 1).join(ROUTE_KEY_SEPARATOR)))

const undocumentedRoutes = ({ label, target }: Pick<Translation, "label" | "target">): string[] => {
  const documented = new Set(inlineCode(target).map((code) => code.replace(ROUTES_PREFIX, "")))

  return [...ROUTE_PATHS.keys()].filter((name) => !isDocumentedRoute({ documented, name })).map((name) => `${label} does not list ${name}`)
}

const routeProblems = ({ label, target }: Translation): string[] => [
  ...tableRows(target).flatMap(([pathCell = "", constantCell = ""]) => {
    const [path] = inlineCode(pathCell)
    const [constant = ""] = inlineCode(constantCell)
    const route = ROUTE_PATHS.get(constant)

    if (route === undefined || [route, `${route}${ROUTE_WILDCARD}`].includes(path ?? "")) {
      return []
    }

    return [`${label} lists ${String(path)} for ROUTES.${constant}, which is ${route}`]
  }),
  ...undocumentedRoutes({ label, target }),
]

const scriptProblems = ({ label, target }: Translation): string[] => {
  const documented = firstColumnCode(target)

  return [
    ...undocumented({ documented, expected: packageScripts, label }),
    ...[...documented]
      .filter((script) => !packageScripts.has(script))
      .map((script) => `${label} lists ${script}, which package.json does not define`),
  ]
}

const changedItems = ({ items, label, source, target }: Translation & { items: (text: string) => string[] }): string[] => {
  const expected = new Set(items(source))
  const found = new Set(items(target))

  return [
    ...[...expected].filter((item) => !found.has(item)).map((item) => `${label} leaves out ${item} from the English page`),
    ...[...found].filter((item) => !expected.has(item)).map((item) => `${label} adds ${item}, which the English page does not have`),
  ]
}

const tableRowProblems = ({ label, source, target }: Translation): string[] => {
  const expected = tableRows(source).length
  const found = tableRows(target).length

  return found === expected ? [] : [`${label} has ${String(found)} table rows where the English page has ${String(expected)}`]
}

const structureProblems = (translation: Translation): string[] => [
  ...[inlineCodeOf, componentsOf, linksOf].flatMap((items) => changedItems({ ...translation, items })),
  ...tableRowProblems(translation),
]

const DOCS_PAGE_CHECKS: Readonly<Record<string, (translation: Translation) => string[]>> = {
  "docs/reference/package-scripts": scriptProblems,
  "docs/reference/routes": routeProblems,
}

const codeValueProblems = (translation: Translation): string[] => {
  const page = translation.label.slice(0, -`.${translation.locale}.mdx`.length)

  if (page.startsWith(DOCS_PREFIX)) {
    return [...quotedSourceProblems(translation), ...hostProblems(translation), ...(DOCS_PAGE_CHECKS[page]?.(translation) ?? [])]
  }

  return quotedSourceProblems(translation)
}

const untranslatedParagraphProblems = ({ label, source, target }: Translation): string[] => {
  const translatedParagraphs = new Set(proseParagraphs(target))
  const untranslated = proseParagraphs(source).some((paragraph) => translatedParagraphs.has(paragraph))

  return untranslated ? [`Untranslated English paragraph in ${label}`] : []
}

const untranslatedFieldProblems = ({ label, source, target }: Translation): string[] => {
  const sourceMetadata = readFrontmatter(source)
  const metadata = readFrontmatter(target)

  return TRANSLATED_FIELDS.filter((field) => {
    const original = sourceMetadata[field]

    return typeof original === "string" && isEnglishProse(original) && metadata[field] === original
  }).map((field) => `Untranslated ${field} in ${label}`)
}

const dateOf = ({ field, value }: { readonly field: string; readonly value: string | undefined }): string =>
  value === undefined ? `no ${field}` : `${field} ${value}`

const dateProblems = ({ label, source, target }: Translation): string[] => {
  const expected = datesSchema.parse(readFrontmatter(source))
  const found = datesSchema.parse(readFrontmatter(target))

  return DATE_FIELDS.filter((field) => found[field] !== expected[field]).map(
    (field) =>
      `${label} has ${dateOf({ field, value: found[field] })} where the English page has ${dateOf({ field, value: expected[field] })}`,
  )
}

const titleProblems = ({ label, target }: Translation): string[] => {
  const { title } = readFrontmatter(target)

  return typeof title === "string" && title.trim().length > 0 ? [] : [`Missing title in ${label}`]
}

const productNameProblems = ({ label, target }: Translation): string[] => {
  const metadata = readFrontmatter(target)

  return TITLE_FIELDS.flatMap((field) => {
    const value = metadata[field]

    return typeof value === "string" ? productNameSpaceProblems(value).map((problem) => `${label} ${field} ${problem}`) : []
  })
}

const ENTRY_ITEM = /^- \S/u

const entryKeyProblems = ({ label, locale }: Translation): string[] => {
  const key = label.slice(CHANGELOG_PREFIX.length, -`.${locale}.mdx`.length)

  return ENTRY_KEY.test(key) ? [] : [`${label} is named after neither a pull request number nor a full commit hash`]
}

const entryItemProblems = ({ label, target }: Translation): string[] => {
  if (entryItems(target).every((line) => ENTRY_ITEM.test(line))) {
    return []
  }

  return [
    `${label} must be a list of one-line bullets, each starting with "- ", because the changelog ends every bullet with its pull request and release`,
  ]
}

const addressProblems = ({ label, locale, target }: Translation): string[] =>
  formOfAddressProblems({ locale, text: target.replaceAll(CODE_BLOCK_PATTERN, "").replaceAll(INLINE_CODE_PATTERN, "") }).map(
    (problem) => `${label} ${problem}`,
  )

const spaceProblems = ({ label, locale, target }: Translation): string[] => {
  if (label.startsWith(CHANGELOG_PREFIX)) {
    return []
  }

  const text = target
    .replaceAll(CODE_BLOCK_PATTERN, "")
    .replaceAll(INLINE_CODE_PATTERN, "")
    .replaceAll(TABLE_DELIMITER_PATTERN, "")
    .replaceAll(LINE_BREAK_PATTERN, " ")

  return [...noBreakSpaceProblems({ locale, text }), ...percentSpaceProblems({ locale, text })].map((problem) => `${label} ${problem}`)
}

const hasSearchSnippet = ({ label, post }: { readonly label: string; readonly post: zod.infer<typeof snippetSchema> }): boolean =>
  label.startsWith(DOCS_PREFIX) || (label.startsWith(BLOG_PREFIX) && post.tags.includes(BLOG_TAG.COMPARISON))

const searchSnippetOf = ({ label, locale, target }: Pick<Translation, "label" | "locale" | "target">) => {
  const post = snippetSchema.parse(readFrontmatter(target))

  return {
    post,
    snippet: {
      description: post.metaDescription ?? post.description ?? "",
      label,
      locale,
      title: buildTitle({ locale, title: post.metaTitle ?? post.title }),
    },
  }
}

const searchSnippetProblems = (translation: Translation): string[] => {
  const { post, snippet } = searchSnippetOf(translation)

  return hasSearchSnippet({ label: translation.label, post }) ? snippetLengthProblems(snippet) : []
}

const localizedSnippetOf = (page: Pick<Translation, "label" | "locale" | "target">) => {
  const { post, snippet } = searchSnippetOf(page)

  return { ...snippet, page: page.label.slice(0, -`.${page.locale}.mdx`.length), title: post.metaTitle ?? post.title }
}

export const duplicateSnippetProblems = (pages: readonly Translation[]): string[] => {
  const docs = pages.filter(({ label }) => label.startsWith(DOCS_PREFIX))

  return [
    ...sharedSnippetProblems(docs.map((page) => searchSnippetOf(page).snippet)),
    ...untranslatedSnippetProblems(docs.map((page) => localizedSnippetOf(page))),
  ]
}

const versionProblems = ({ label, locale, target }: Translation): string[] =>
  packageVersionProblems({ locale, text: proseOf(target) }).map((problem) => `${label} ${problem}`)

const changelogEntryProblems = (translation: Translation): string[] => [...entryKeyProblems(translation), ...entryItemProblems(translation)]

const frontmatterProblems = (translation: Translation): string[] => [
  ...titleProblems(translation),
  ...productNameProblems(translation),
  ...searchSnippetProblems(translation),
]

export const mdxProblems = (translation: Translation): string[] => {
  const { label, locale, source, target } = translation
  const isChangelogEntry = label.startsWith(CHANGELOG_PREFIX)
  const problems = isChangelogEntry ? changelogEntryProblems(translation) : frontmatterProblems(translation)

  if (!isDeepStrictEqual(codeBlocks(source), codeBlocks(target))) {
    problems.push(`Changed code examples in ${label}`)
  }

  if (TRANSLATION_MARKER_PATTERN.test(target)) {
    problems.push(`Unresolved translation marker in ${label}`)
  }

  if (textOutsideJsxTags(proseWithoutCode(target).replaceAll(ESCAPED_BRACE_PATTERN, "")).some((text) => BRACE_PATTERN.test(text))) {
    problems.push(`A brace outside code in ${label} is an MDX expression, which fails when the page renders`)
  }

  problems.push(
    ...codeValueProblems(translation),
    ...linkProblems(translation),
    ...bareUrlProblems(translation),
    ...addressProblems(translation),
    ...spaceProblems(translation),
    ...versionProblems(translation),
  )

  if (locale === I18N.DEFAULT_LOCALE) {
    return problems
  }

  problems.push(...structureProblems(translation), ...untranslatedParagraphProblems(translation))

  return isChangelogEntry ? problems : [...problems, ...untranslatedFieldProblems(translation), ...dateProblems(translation)]
}

export const postCodeProblems = ({ label, target }: Pick<Translation, "label" | "target">): string[] =>
  postMdxProblems(frontmatter(target).content).map((problem) => `${label}, ${problem}`)

const postProblems = (root: string): string[] =>
  listFiles(join(root, CONTENT_DIR, BLOG_PREFIX))
    .filter((path) => path.endsWith(".mdx"))
    .flatMap((path) => postCodeProblems({ label: relative(join(root, CONTENT_DIR), path), target: readFileSync(path, "utf8") }))

const navigationSlugs = (meta: string): string[] =>
  metaSchema.parse(JSON.parse(meta)).pages.map((page) => (NAVIGATION_SEPARATOR_PATTERN.test(page) ? NAVIGATION_SEPARATOR : page))

export const metaProblems = ({ label, source, target }: Translation): string[] =>
  isDeepStrictEqual(navigationSlugs(source), navigationSlugs(target)) ? [] : [`Changed navigation slugs in ${label}`]

interface SourcePage {
  readonly locale: SupportedLocale
  readonly root: string
  readonly source: string
  readonly sourcePath: string
}

const translationProblems = ({ locale, root, source, sourcePath }: SourcePage): string[] => {
  const isMdx = sourcePath.endsWith(SOURCE_MDX_SUFFIX)
  const suffix = isMdx ? SOURCE_MDX_SUFFIX : SOURCE_META_SUFFIX
  const targetPath = `${sourcePath.slice(0, -suffix.length)}.${locale}.${isMdx ? "mdx" : "json"}`
  const label = relative(join(root, CONTENT_DIR), targetPath)

  if (existsSync(targetPath)) {
    const translation = { label, locale, source, target: readFileSync(targetPath, "utf8") }

    return isMdx ? mdxProblems(translation) : metaProblems(translation)
  }

  return [`Missing ${label}`]
}

export const sourcePages = (root = process.cwd()): string[] =>
  listFiles(join(root, CONTENT_DIR))
    .filter((path) => path.endsWith(SOURCE_MDX_SUFFIX) || path.endsWith(SOURCE_META_SUFFIX))
    .map((path) => relative(join(root, CONTENT_DIR), path))

export const pageProblems = ({ page, root = process.cwd() }: { page: string; root?: string }): string[] => {
  const sourcePath = join(root, CONTENT_DIR, page)
  const source = readFileSync(sourcePath, "utf8")

  return I18N.SUPPORTED_LOCALES.flatMap((locale) => translationProblems({ locale, root, source, sourcePath }))
}

const docsTranslations = (root: string): Translation[] =>
  sourcePages(root)
    .filter((page) => page.startsWith(DOCS_PREFIX) && page.endsWith(SOURCE_MDX_SUFFIX))
    .flatMap((page) =>
      I18N.SUPPORTED_LOCALES.flatMap((locale) => {
        const label = `${page.slice(0, -SOURCE_MDX_SUFFIX.length)}.${locale}.mdx`
        const path = join(root, CONTENT_DIR, label)

        if (existsSync(path)) {
          const target = readFileSync(path, "utf8")

          return [{ label, locale, source: target, target }]
        }

        return []
      }),
    )

export const pullRequestEntryProblems = ({ ref, root = process.cwd() }: { ref: string; root?: string }): string[] => {
  const pullRequest = pullRequestOf(ref)

  if (pullRequest === undefined || existsSync(join(root, CHANGELOG_DIRECTORY, `${pullRequest}${SOURCE_MDX_SUFFIX}`))) {
    return []
  }

  return [`Pull request #${pullRequest} has no changelog entry: add ${CHANGELOG_DIRECTORY}/${pullRequest}.<locale>.mdx in every locale`]
}

export const CONTENT_PASSED = `✅ Content files, navigation, code examples, inline code, components, links and tables match across ${I18N.SUPPORTED_LOCALES.length} locales, the docs quote the code's own values, no blog post runs code, no title or metaTitle breaks a product name, and every exact version in the docs, blog and changelog follows its package.`

export const checkContent = (root = process.cwd()): void => {
  const problems = [
    ...sourcePages(root).flatMap((page) => pageProblems({ page, root })),
    ...postProblems(root),
    ...duplicateSnippetProblems(docsTranslations(root)),
    ...pullRequestEntryProblems({ ref: process.env["GITHUB_REF"] ?? "", root }),
  ]

  if (problems.length > 0) {
    console.error(problems.join("\n"))
    process.exitCode = FAILURE_EXIT_CODE
  } else {
    console.log(CONTENT_PASSED)
  }
}

runProgram({ main: checkContent, meta: import.meta })
