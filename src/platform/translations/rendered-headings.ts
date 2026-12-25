import type { AbstractIntlMessages } from "use-intl"

import {
  CONTROL_ELEMENTS,
  HEADING_ELEMENTS,
  HEADING_STYLES,
  LABEL_STYLE,
  VALUE_ELEMENT,
  headingEndingProblems,
  unpunctuatedEndingProblems,
} from "~/src/platform/translations/heading-punctuation"
import {
  type ComponentReference,
  KEY_SEPARATOR,
  type KeyRead,
  type RenderChain,
  type RenderedElement,
  type TranslationUsage,
} from "~/src/platform/translations/translation-usage"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

export const RENDER_ROLE = { HEADING: "heading", LABEL: "label", TEXT: "text" } as const

export type RenderRole = (typeof RENDER_ROLE)[keyof typeof RENDER_ROLE]

export const PAGE_KIND = { MARKETING: "marketing", REFERENCE: "reference" } as const

export type PageKind = (typeof PAGE_KIND)[keyof typeof PAGE_KIND]

const ROUTES_DIRECTORY = "src/routes/"
const MARKETING_ROOT = /^src\/(?:router\.tsx|routes\/_site\._marketing\.)/u
const REFERENCE_ROOT = /^src\/routes\/(?:_site\._marketing\.(?:authors|blog|courses\.\$course)|_site\.docs)\./u
const PAGE_METADATA = /\.metadata\.(?:description|title)$/u
const PAGE_TITLE = ".metadata.title"
const NAME = ".name"

const HEADING_ELEMENT_NAMES: ReadonlySet<string> = new Set(HEADING_ELEMENTS)
const CONTROL_ELEMENT_NAMES: ReadonlySet<string> = new Set(CONTROL_ELEMENTS)
const HEADING_STYLE_NAMES: ReadonlySet<string> = new Set(HEADING_STYLES)

const isLabel = ({ classes }: RenderedElement): boolean => classes.includes(LABEL_STYLE)

const isHeading = ({ classes, name }: RenderedElement): boolean =>
  HEADING_ELEMENT_NAMES.has(name) || (name !== VALUE_ELEMENT && classes.some((style) => HEADING_STYLE_NAMES.has(style)))

export const roleOf = (chain: RenderChain): RenderRole => {
  const decisive = chain.find((element) => isLabel(element) || isHeading(element))

  if (decisive) {
    return isLabel(decisive) ? RENDER_ROLE.LABEL : RENDER_ROLE.HEADING
  }

  return chain.some(({ name }) => CONTROL_ELEMENT_NAMES.has(name)) ? RENDER_ROLE.LABEL : RENDER_ROLE.TEXT
}

const componentId = ({ file, name }: ComponentReference): string => `${file}#${name}`

const reachable = ({
  components,
  found = new Set<string>(),
  roots,
}: {
  readonly components: TranslationUsage["components"]
  readonly found?: Set<string>
  readonly roots: readonly ComponentReference[]
}): Set<string> => {
  for (const root of roots.filter((candidate) => !found.has(componentId(candidate)))) {
    found.add(componentId(root))
    reachable({
      components,
      found,
      roots: (components.get(root.file)?.get(root.name) ?? []).filter(({ file }) => !file.startsWith(ROUTES_DIRECTORY)),
    })
  }

  return found
}

const isReferenceRoot = (file: string): boolean => REFERENCE_ROOT.test(file)

const isMarketingRoot = (file: string): boolean => MARKETING_ROOT.test(file) && !isReferenceRoot(file)

export const pageKindOf = (components: TranslationUsage["components"]): ((read: Pick<KeyRead, "file" | "owner">) => PageKind[]) => {
  const rootsIn = (isRoot: (file: string) => boolean): ComponentReference[] =>
    [...components.entries()]
      .filter(([file]) => isRoot(file))
      .flatMap(([file, owners]) => [...owners.keys()].map((name) => ({ file, name })))
  const marketing = reachable({ components, roots: rootsIn(isMarketingRoot) })
  const reference = reachable({ components, roots: rootsIn(isReferenceRoot) })

  return (read) => {
    const id = componentId({ file: read.file, name: read.owner })

    if (isMarketingRoot(read.file) || marketing.has(id)) {
      return [PAGE_KIND.MARKETING]
    }

    return isReferenceRoot(read.file) || reference.has(id) ? [PAGE_KIND.REFERENCE] : []
  }
}

export interface RenderedKey {
  readonly key: string
  readonly kind: PageKind
  readonly role: RenderRole
  readonly where: string
}

const prefixOf = (read: KeyRead): string => read.parts.slice(0, 1).join("")

const isRenderedBy = ({
  key,
  read,
  readsKey,
}: {
  readonly key: string
  readonly read: KeyRead
  readonly readsKey: (read: { readonly key: string; readonly keyRead: KeyRead }) => boolean
}): boolean => key.startsWith(prefixOf(read)) && (read.parts.length === 1 || !PAGE_METADATA.test(key)) && readsKey({ key, keyRead: read })

export const renderedKeys = ({
  keys,
  readsKey,
  usage,
}: {
  readonly keys: readonly string[]
  readonly readsKey: (read: { readonly key: string; readonly keyRead: KeyRead }) => boolean
  readonly usage: TranslationUsage
}): RenderedKey[] => {
  const kindOf = pageKindOf(usage.components)

  return usage.reads.flatMap((read) => {
    const kinds = kindOf(read)
    const roles = [...new Set(read.chains.map((chain) => roleOf(chain)))].filter((role) => role !== RENDER_ROLE.TEXT)

    if (kinds.length === 0 || roles.length === 0 || prefixOf(read).length === 0) {
      return []
    }

    const where = `${read.file}:${String(read.line)}`

    return kinds.flatMap((kind) =>
      keys.filter((key) => isRenderedBy({ key, read, readsKey })).flatMap((key) => roles.map((role) => ({ key, kind, role, where }))),
    )
  })
}

const endsSentence = ({ key, kind, role }: RenderedKey): boolean =>
  kind === PAGE_KIND.MARKETING && role === RENDER_ROLE.HEADING && !key.endsWith(NAME)

const messageAt = ({ key, messages }: { readonly key: string; readonly messages: AbstractIntlMessages }): string => {
  let value: AbstractIntlMessages | string = messages

  for (const segment of key.split(KEY_SEPARATOR)) {
    value = typeof value === "string" ? value : (value[segment] ?? "")
  }

  return typeof value === "string" ? value : ""
}

export const headingPunctuationProblems = ({
  keys,
  messages,
  rendered,
}: {
  readonly keys: readonly string[]
  readonly messages: ReadonlyMap<SupportedLocale, AbstractIntlMessages>
  readonly rendered: readonly RenderedKey[]
}): string[] => {
  const checks = [
    ...rendered.map((placement) => ({ endsSentence: endsSentence(placement), key: placement.key, where: placement.where })),
    ...keys.filter((key) => key.endsWith(PAGE_TITLE)).map((key) => ({ endsSentence: false, key, where: "page title" })),
  ]
  const unique = checks.filter(
    (check, index) => checks.findIndex((other) => other.key === check.key && other.endsSentence === check.endsSentence) === index,
  )

  return [...messages].flatMap(([locale, localeMessages]) =>
    unique.flatMap((check) => {
      const value = messageAt({ key: check.key, messages: localeMessages })
      const problems = check.endsSentence ? headingEndingProblems({ locale, value }) : unpunctuatedEndingProblems({ locale, value })

      return problems.map((problem) => `  ${locale}/${check.key} (${check.where}): ${problem}`)
    }),
  )
}
