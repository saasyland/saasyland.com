import { __unstable__loadDesignSystem } from "@tailwindcss/node"
import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"

export const TAILWIND_STYLESHEET = "./src/presentation/styles/globals.css"

const REPOSITORY_ROOT = join(import.meta.dirname, "../../..")

const ROOT_FONT_SIZE_PX = 16

const CLASS_SELECTOR = /^\.(?:\\[\da-f]{1,6} ?|\\.|[\w\u0080-\uFFFF-])+/iu

const MARKER_CLASS = /^(?:group|peer)(?:\/|$)/u

const CLASS_ATTRIBUTE = /(?<=\bclass(?:Name)?=\\?["'])[^"']*/gu

const CLASS_TOKEN = /\S+/gu

type Design = Awaited<ReturnType<typeof __unstable__loadDesignSystem>>

type CssNode = ReturnType<Design["candidatesToAst"]>[number][number]

export interface ClassToken {
  readonly index: number
  readonly text: string
}

export interface ClassFix extends ClassToken {
  readonly canonical: string
}

interface ClassMeaning {
  readonly canonical: string
  readonly effect: string
}

export interface TailwindDesign {
  readonly conflictsIn: (tokens: readonly ClassToken[]) => string[][]
  readonly fixesIn: (tokens: readonly ClassToken[]) => ClassFix[]
  readonly isClassList: (tokens: readonly ClassToken[]) => boolean
}

const effectsOf = ({ conditions, nodes }: { readonly conditions: readonly string[]; readonly nodes: readonly CssNode[] }): string[] => [
  ...nodes.filter((node) => node.kind === "declaration").map(({ property }) => [...conditions, property].join(" ")),
  ...nodes
    .filter((node) => node.kind === "rule")
    .flatMap((rule) => effectsOf({ conditions: [...conditions, rule.selector.replace(CLASS_SELECTOR, "&")], nodes: rule.nodes })),
  ...nodes
    .filter((node) => node.kind === "at-rule")
    .flatMap((rule) => effectsOf({ conditions: [...conditions, rule.name, rule.params], nodes: rule.nodes })),
]

export const classTokensIn = (text: string): ClassToken[] =>
  Array.from(text.matchAll(CLASS_TOKEN), ({ 0: token, index }) => ({ index, text: token }))

export const classListsIn = (text: string): ClassToken[][] => {
  const attributes = Array.from(text.matchAll(CLASS_ATTRIBUTE), ({ 0: classes, index: start }) =>
    classTokensIn(classes).map(({ index, text: token }) => ({ index: start + index, text: token })),
  )

  return attributes.length === 0 ? [classTokensIn(text)] : attributes
}

export const loadTailwindDesign = async (stylesheet: string): Promise<TailwindDesign> => {
  const file = join(REPOSITORY_ROOT, stylesheet)
  const design = await __unstable__loadDesignSystem(readFileSync(file, "utf8"), { base: dirname(file) })
  const classNames = design.getClassList().map(([name]) => name)
  const meanings = new Map<string, ClassMeaning>()

  design.candidatesToCss(classNames)
  design.canonicalizeCandidates(classNames, { rem: ROOT_FONT_SIZE_PX })

  const readMeaning = (token: string): ClassMeaning => {
    const effect = effectsOf({ conditions: [], nodes: design.candidatesToAst([token]).flat() }).join("\n")
    const [canonical = token] = effect === "" ? [] : design.canonicalizeCandidates([token], { rem: ROOT_FONT_SIZE_PX })

    return { canonical, effect }
  }

  const meaningOf = (token: string): ClassMeaning => {
    const meaning = meanings.get(token) ?? readMeaning(token)
    meanings.set(token, meaning)

    return meaning
  }

  return {
    conflictsIn: (tokens) => {
      const classes = tokens.map(({ text }) => text).filter((text) => meaningOf(text).effect !== "")

      return [...Map.groupBy(classes, (text) => meaningOf(text).effect).values()].filter(({ length }) => length > 1)
    },

    fixesIn: (tokens) =>
      tokens
        .map(({ index, text }) => ({ canonical: meaningOf(text).canonical, index, text }))
        .filter(({ canonical, text }) => canonical !== text),

    isClassList: (tokens) => tokens.every(({ text }) => MARKER_CLASS.test(text) || meaningOf(text).effect !== ""),
  }
}
