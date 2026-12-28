import type { AbstractIntlMessages } from "use-intl"

import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { TRANSLATIONS } from "~/src/modules/_core/constants/translations"
import type { Translations } from "~/src/modules/_core/types/translations"

import { headingEndingProblems, unpunctuatedEndingProblems } from "~/src/lib/translations/heading-punctuation"

const ROUTES_DIRECTORY = "src/routes/"
const MARKETING_ROOT = /^src\/(?:router\.ts|routes\/_site\._marketing\.)/u
const REFERENCE_ROOT = /^src\/routes\/(?:_site\._marketing\.(?:authors|blog|courses\.\$course)|_site\.docs)\./u
const PAGE_METADATA = /\.metadata\.(?:description|title)$/u
const PAGE_TITLE = ".metadata.title"
const NAME = ".name"

const HEADING_ELEMENT_NAMES: ReadonlySet<string> = new Set(TRANSLATIONS.HEADING_ELEMENTS)
const CONTROL_ELEMENT_NAMES: ReadonlySet<string> = new Set(TRANSLATIONS.CONTROL_ELEMENTS)
const HEADING_STYLE_NAMES: ReadonlySet<string> = new Set(TRANSLATIONS.HEADING_STYLES)

const isLabel = ({ classes }: Translations["renderedElement"]): boolean => classes.includes(TRANSLATIONS.LABEL_STYLE)

const isHeading = ({ classes, name }: Translations["renderedElement"]): boolean =>
  HEADING_ELEMENT_NAMES.has(name) || (name !== TRANSLATIONS.VALUE_ELEMENT && classes.some((style) => HEADING_STYLE_NAMES.has(style)))

export const roleOf = (chain: Translations["renderChain"]): Translations["renderRole"] => {
  const decisive = chain.find((element) => isLabel(element) || isHeading(element))

  if (decisive) {
    return isLabel(decisive) ? TRANSLATIONS.RENDER_ROLE.LABEL : TRANSLATIONS.RENDER_ROLE.HEADING
  }

  return chain.some(({ name }) => CONTROL_ELEMENT_NAMES.has(name)) ? TRANSLATIONS.RENDER_ROLE.LABEL : TRANSLATIONS.RENDER_ROLE.TEXT
}

const componentId = ({ file, name }: Translations["componentReference"]): string => `${file}#${name}`

const reachable = ({
  components,
  found = new Set<string>(),
  roots,
}: {
  readonly components: Translations["translationUsage"]["components"]
  readonly found?: Set<string>
  readonly roots: readonly Translations["componentReference"][]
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

export const pageKindOf = (
  components: Translations["translationUsage"]["components"],
): ((read: Pick<Translations["keyRead"], "file" | "owner">) => Translations["pageKind"][]) => {
  const rootsIn = (isRoot: (file: string) => boolean): Translations["componentReference"][] =>
    [...components.entries()]
      .filter(([file]) => isRoot(file))
      .flatMap(([file, owners]) => [...owners.keys()].map((name) => ({ file, name })))
  const marketing = reachable({ components, roots: rootsIn(isMarketingRoot) })
  const reference = reachable({ components, roots: rootsIn(isReferenceRoot) })

  return (read) => {
    const id = componentId({ file: read.file, name: read.owner })

    if (isMarketingRoot(read.file) || marketing.has(id)) {
      return [TRANSLATIONS.PAGE_KIND.MARKETING]
    }

    return isReferenceRoot(read.file) || reference.has(id) ? [TRANSLATIONS.PAGE_KIND.REFERENCE] : []
  }
}

const isRenderedBy = ({
  key,
  read,
  readsKey,
}: {
  readonly key: string
  readonly read: Translations["keyRead"]
  readonly readsKey: (read: { readonly key: string; readonly keyRead: Translations["keyRead"] }) => boolean
}): boolean => {
  const [prefix = ""] = read.parts

  return key.startsWith(prefix) && (read.parts.length === 1 || !PAGE_METADATA.test(key)) && readsKey({ key, keyRead: read })
}

export const renderedKeys = ({
  keys,
  readsKey,
  usage,
}: {
  readonly keys: readonly string[]
  readonly readsKey: (read: { readonly key: string; readonly keyRead: Translations["keyRead"] }) => boolean
  readonly usage: Translations["translationUsage"]
}): Translations["renderedKey"][] => {
  const kindOf = pageKindOf(usage.components)

  return usage.reads
    .filter(({ parts: [prefix] }) => Boolean(prefix))
    .flatMap((read) => {
      const kinds = kindOf(read)
      const roles = [...new Set(read.chains.map((chain) => roleOf(chain)))].filter((role) => role !== TRANSLATIONS.RENDER_ROLE.TEXT)
      const where = `${read.file}:${read.line}`

      return kinds.flatMap((kind) =>
        keys.filter((key) => isRenderedBy({ key, read, readsKey })).flatMap((key) => roles.map((role) => ({ key, kind, role, where }))),
      )
    })
}

const endsSentence = ({ key, kind, role }: Translations["renderedKey"]): boolean =>
  kind === TRANSLATIONS.PAGE_KIND.MARKETING && role === TRANSLATIONS.RENDER_ROLE.HEADING && !key.endsWith(NAME)

const messageAt = ({ key, messages }: { readonly key: string; readonly messages: AbstractIntlMessages }): string => {
  let value: AbstractIntlMessages | string = messages

  for (const segment of key.split(TRANSLATIONS.KEY_SEPARATOR)) {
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
  readonly messages: ReadonlyMap<I18n["locale"], AbstractIntlMessages>
  readonly rendered: readonly Translations["renderedKey"][]
}): string[] => {
  const checks = [
    ...rendered.map((placement) => ({ endsSentence: endsSentence(placement), key: placement.key, where: placement.where })),
    ...keys.filter((key) => key.endsWith(PAGE_TITLE)).map((key) => ({ endsSentence: false, key, where: "page title" })),
  ]
  const places = Map.groupBy(checks, (check) => `${check.key} ${check.endsSentence}`)
  const unique = [...places.values()].flatMap((sharing) => sharing.slice(0, 1))

  return [...messages].flatMap(([locale, localeMessages]) =>
    unique.flatMap((check) => {
      const value = messageAt({ key: check.key, messages: localeMessages })
      const problems = check.endsSentence ? headingEndingProblems({ locale, value }) : unpunctuatedEndingProblems({ locale, value })

      return problems.map((problem) => `  ${locale}/${check.key} (${check.where}): ${problem}`)
    }),
  )
}
