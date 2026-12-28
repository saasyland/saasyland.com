import { __unstable__loadDesignSystem } from "@tailwindcss/node"
import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"

import type { Tailwindcss } from "~/src/integrations/tailwindcss/tailwindcss.types"

import { TAILWINDCSS } from "./tailwindcss.constants.ts"

const REPOSITORY_ROOT = join(import.meta.dirname, "../../..")

interface ClassMeaning {
  readonly canonical: string
  readonly effect: string | undefined
}

const effectsOf = ({
  conditions,
  nodes,
}: {
  readonly conditions: readonly string[]
  readonly nodes: readonly ReturnType<Awaited<ReturnType<typeof __unstable__loadDesignSystem>>["candidatesToAst"]>[number][number][]
}): string[] => [
  ...nodes.filter((node) => node.kind === "declaration").map(({ property }) => [...conditions, property].join(" ")),
  ...nodes
    .filter((node) => node.kind === "rule")
    .flatMap((rule) =>
      effectsOf({ conditions: [...conditions, rule.selector.replace(TAILWINDCSS.CLASS.SELECTOR, "&")], nodes: rule.nodes }),
    ),
  ...nodes
    .filter((node) => node.kind === "at-rule")
    .flatMap((rule) => effectsOf({ conditions: [...conditions, rule.name, rule.params], nodes: rule.nodes })),
]

export const classTokensIn = (text: string): Tailwindcss["classToken"][] =>
  Array.from(text.matchAll(TAILWINDCSS.CLASS.TOKEN), ({ 0: token, index }) => ({ index, text: token }))

export const classListsIn = (text: string): Tailwindcss["classToken"][][] => {
  const attributes = Array.from(text.matchAll(TAILWINDCSS.CLASS.ATTRIBUTE), ({ 0: classes, index }) =>
    classTokensIn(classes).map((token) => ({ index: index + token.index, text: token.text })),
  )

  return attributes.length === 0 ? [classTokensIn(text)] : attributes
}

export const loadTailwindDesign = async (stylesheet: string): Promise<Tailwindcss["design"]> => {
  const file = join(REPOSITORY_ROOT, stylesheet)
  const design = await __unstable__loadDesignSystem(readFileSync(file, "utf8"), { base: dirname(file) })
  const classNames = design.getClassList().map(([name]) => name)
  const meanings = new Map<string, ClassMeaning>()

  design.candidatesToCss(classNames)
  design.canonicalizeCandidates(classNames, { rem: TAILWINDCSS.ROOT_FONT_SIZE_PX })

  const readMeaning = (token: string): ClassMeaning => {
    const effects = effectsOf({ conditions: [], nodes: design.candidatesToAst([token]).flat() })
    const [effect] = effects
    const [canonical = token] = effect ? design.canonicalizeCandidates([token], { rem: TAILWINDCSS.ROOT_FONT_SIZE_PX }) : []

    return { canonical, effect: effect && effects.join("\n") }
  }

  const meaningOf = (token: string): ClassMeaning => {
    const meaning = meanings.get(token) ?? readMeaning(token)
    meanings.set(token, meaning)

    return meaning
  }

  return {
    conflictsIn: (tokens) => {
      const classes = tokens.map(({ text }) => text).filter((text) => meaningOf(text).effect)

      return [...Map.groupBy(classes, (text) => meaningOf(text).effect).values()].filter(({ length }) => length > 1)
    },

    fixesIn: (tokens) =>
      tokens
        .map(({ index, text }) => ({ canonical: meaningOf(text).canonical, index, text }))
        .filter(({ canonical, text }) => canonical !== text),

    isClassList: (tokens) => tokens.every(({ text }) => TAILWINDCSS.MARKER_CLASS.test(text) || Boolean(meaningOf(text).effect)),
  }
}
