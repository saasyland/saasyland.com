import { __unstable__loadDesignSystem } from "@tailwindcss/node"
import { readFileSync } from "node:fs"
import { dirname } from "node:path"

import { TAILWINDCSS } from "~/src/integrations/tailwindcss/tailwindcss.constants"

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
      effectsOf({ conditions: [...conditions, rule.selector.replace(TAILWINDCSS.CLASS_SELECTOR, "&")], nodes: rule.nodes }),
    ),
  ...nodes
    .filter((node) => node.kind === "at-rule")
    .flatMap((rule) => effectsOf({ conditions: [...conditions, rule.name, rule.params], nodes: rule.nodes })),
]

export const loadTailwindDesign = async (stylesheet: string) => {
  const design = await __unstable__loadDesignSystem(readFileSync(stylesheet, "utf8"), { base: dirname(stylesheet) })
  const classNames = design.getClassList().map(([name]) => name)
  const meanings = new Map<string, ClassMeaning>()

  design.candidatesToCss(classNames)
  design.canonicalizeCandidates(classNames, { rem: TAILWINDCSS.ROOT_FONT_SIZE_PX })

  const readMeaning = (name: string): ClassMeaning => {
    const effects = effectsOf({ conditions: [], nodes: design.candidatesToAst([name]).flat() })
    const [effect] = effects
    const [canonical = name] = effect ? design.canonicalizeCandidates([name], { rem: TAILWINDCSS.ROOT_FONT_SIZE_PX }) : []

    return { canonical, effect: effect && effects.join("\n") }
  }

  const meaningOf = (name: string): ClassMeaning => {
    const meaning = meanings.get(name) ?? readMeaning(name)
    meanings.set(name, meaning)

    return meaning
  }

  const conflictsIn = (names: readonly string[]): string[][] => {
    const classes = names.filter((name) => meaningOf(name).effect)

    return [...Map.groupBy(classes, (name) => meaningOf(name).effect).values()].filter(({ length }) => length > 1)
  }

  const isClassList = (names: readonly string[]): boolean =>
    names.every((name) => TAILWINDCSS.MARKER_CLASS.test(name) || Boolean(meaningOf(name).effect))

  return {
    problemsIn: (classes: string): string[] => {
      const names = classes.split(/\s+/u).filter(Boolean)
      const conflicts = isClassList(names) ? conflictsIn(names) : []

      return [
        ...names.filter((name) => meaningOf(name).canonical !== name).map((name) => `write ${name} as ${meaningOf(name).canonical}`),
        ...conflicts.map((conflict) => `keep one of ${conflict.join(", ")}`),
      ]
    },
  }
}
