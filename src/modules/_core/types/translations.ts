import type { ESTree } from "vite/rolldown/utils"

import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import type { TRANSLATIONS } from "~/src/modules/_core/constants/translations"
import type { SyntaxTree } from "~/src/modules/_core/types/syntax-tree"

export interface Translations {
  componentReference: {
    readonly file: string
    readonly name: string
  }
  copyProblem: {
    readonly line: number
    readonly meaning: string
    readonly never: string
    readonly preferred: readonly string[]
    readonly word: string
  }
  copySource: {
    readonly glossary: Translations["glossary"]
    readonly source: string
  }
  glossary: {
    readonly checkedTerms: readonly Translations["glossaryTerm"][]
    readonly contextTerms: readonly string[]
    readonly englishNote: string
    readonly language: string
    readonly locale: I18n["locale"]
    readonly quotations: readonly (readonly [open: string, close: string])[]
    readonly rows: readonly (readonly [meaning: string, preferred: readonly string[], never: readonly string[]])[]
  }
  glossaryTerm: {
    readonly meaning: string
    readonly never: string
    readonly pattern: RegExp
    readonly preferred: readonly string[]
  }
  indexedModule: {
    readonly file: string
    readonly module: SyntaxTree["module"]
    readonly references: ReadonlyMap<ESTree.Node, readonly ESTree.Node[]>
    readonly source: string
    readonly targets: ReadonlyMap<ESTree.Node, Translations["target"]>
  }
  keyRead: {
    readonly chains: readonly Translations["renderChain"][]
    readonly file: string
    readonly line: number
    readonly method: Translations["translatorMethod"]
    readonly owner: string
    readonly parts: readonly string[]
  }
  located: {
    readonly file: string
    readonly node: ESTree.Node
  }
  noBreakSpaceMarks: {
    readonly after: readonly string[]
    readonly before: readonly string[]
  }
  pageKind: (typeof TRANSLATIONS.PAGE_KIND)[keyof typeof TRANSLATIONS.PAGE_KIND]
  project: {
    readonly files: ReadonlySet<string>
    readonly modules: Map<string, Translations["indexedModule"]>
    readonly read: (file: string) => string
  }
  renderChain: readonly Translations["renderedElement"][]
  renderedElement: {
    readonly classes: readonly string[]
    readonly name: string
  }
  renderedKey: {
    readonly key: string
    readonly kind: Translations["pageKind"]
    readonly role: Translations["renderRole"]
    readonly where: string
  }
  renderRole: (typeof TRANSLATIONS.RENDER_ROLE)[keyof typeof TRANSLATIONS.RENDER_ROLE]
  sentenceEndings: {
    readonly exclamation: string
    readonly question: string
    readonly statement: string
  }
  tagGrammar: {
    readonly attribute: RegExp
    readonly opening: RegExp
  }
  target: {
    readonly declaration?: ESTree.Node
    readonly path?: readonly string[]
    readonly source?: string
  }
  translationUsage: {
    readonly declared: Set<string>
    readonly given: ReadonlyMap<string, ReadonlySet<string>>
    readonly components: ReadonlyMap<string, ReadonlyMap<string, readonly Translations["componentReference"][]>>
    readonly own: ReadonlyMap<string, ReadonlySet<string>>
    readonly reads: readonly Translations["keyRead"][]
  }
  translatorMethod: (typeof TRANSLATIONS.TRANSLATOR_METHOD)[keyof typeof TRANSLATIONS.TRANSLATOR_METHOD]
}
