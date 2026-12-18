import { type ESTree, type Visitor, definePlugin, defineRule } from "vite-plus/lint/plugins"

import { nameOf } from "./hydration-plugin.ts"
import { isTestTitle } from "./radius-plugin.ts"

const HAND_WRITTEN_TRANSITION = /^transition-\[(?<properties>[^\]]+)\]$/u

const TRANSFORM_PROPERTY = "transform"

const TRANSFORM_UTILITY = "transform-"

const STARTING_VARIANT = "starting"

const MOVEMENT_UTILITY = /^-?(?<property>translate|scale|rotate)-/u

const INERT = "inert"

const ATTRIBUTE_METHODS = new Set(["setAttribute", "toggleAttribute"])

const IMPORTANT = /^!|!$/gu

const OPENERS = new Set(["(", "["])

const CLOSERS = new Set([")", "]"])

interface ClassToken {
  readonly utility: string
  readonly variants: readonly string[]
}

const tokenOf = (token: string): ClassToken => {
  const variants: string[] = []
  let depth = 0
  let start = 0
  for (let index = 0; index < token.length; index += 1) {
    const character = token.charAt(index)
    if (OPENERS.has(character)) {
      depth += 1
    } else if (CLOSERS.has(character)) {
      depth -= 1
    } else if (character === ":" && depth === 0) {
      variants.push(token.slice(start, index))
      start = index + 1
    }
  }

  return { utility: token.slice(start).replaceAll(IMPORTANT, ""), variants }
}

const tokensOf = (text: string): ClassToken[] =>
  text
    .split(/\s+/u)
    .filter((token) => token.length > 0)
    .map((token) => tokenOf(token))

const classTokenVisitor = (check: (node: ESTree.Node, tokens: readonly ClassToken[]) => void): Visitor => ({
  Literal: (node) => {
    if (typeof node.value === "string" && !isTestTitle(node)) {
      check(node, tokensOf(node.value))
    }
  },

  TemplateElement: (node) => {
    if (!isTestTitle(node)) {
      check(node, tokensOf(node.value.cooked ?? node.value.raw))
    }
  },
})

const transitionedProperties = (utility: string): readonly string[] =>
  HAND_WRITTEN_TRANSITION.exec(utility)?.groups?.["properties"]?.split(",") ?? []

const movedProperty = (utility: string): string => MOVEMENT_UTILITY.exec(utility)?.groups?.["property"] ?? ""

const isStarting = ({ variants }: ClassToken): boolean => variants.includes(STARTING_VARIANT)

const endsOn = ({ entry, tokens }: { readonly entry: ClassToken; readonly tokens: readonly ClassToken[] }): boolean => {
  const outer = new Set(entry.variants.filter((variant) => variant !== STARTING_VARIANT))

  return tokens.some(
    (token) =>
      !isStarting(token) &&
      token.variants.every((variant) => outer.has(variant)) &&
      movedProperty(token.utility) === movedProperty(entry.utility),
  )
}

export const transitionNamesProperty = defineRule({
  create: (context) =>
    classTokenVisitor((node, tokens) => {
      const setsTransform = tokens.some(({ utility }) => utility.startsWith(TRANSFORM_UTILITY))
      for (const { utility } of tokens) {
        if (!setsTransform && transitionedProperties(utility).includes(TRANSFORM_PROPERTY)) {
          context.report({ data: { utility }, messageId: "transform", node })
        }
      }
    }),

  meta: {
    docs: {
      description:
        "A hand-written transition names the property its utilities set: translate, scale or rotate, and transform only beside a transform-* utility.",
    },
    messages: {
      transform:
        "{{utility}} names transform, which no utility in this class list sets: translate-*, scale-* and rotate-* set the translate, scale and rotate properties. Name those instead.",
    },
    type: "problem",
  },
})

export const startingEndValue = defineRule({
  create: (context) =>
    classTokenVisitor((node, tokens) => {
      for (const token of tokens.filter((candidate) => isStarting(candidate) && movedProperty(candidate.utility) !== "")) {
        if (!endsOn({ entry: token, tokens })) {
          context.report({ data: { property: movedProperty(token.utility), utility: token.utility }, messageId: "end", node })
        }
      }
    }),

  meta: {
    docs: {
      description: "An element that enters from a starting: translate, scale or rotate value also sets the value it ends on.",
    },
    messages: {
      end: "starting:{{utility}} has no {{property}}-* value to end on in this class list, so WebKit starts no transition. Add the value it ends on, as translate-y-0 follows starting:-translate-y-2.",
    },
    type: "problem",
  },
})

const isInertName = (node: ESTree.Node): boolean => node.type === "Literal" && nameOf(node) === INERT

export const noInert = defineRule({
  create: (context) => ({
    AssignmentExpression: (node) => {
      if (node.left.type === "MemberExpression" && nameOf(node.left) === INERT) {
        context.report({ messageId: "inert", node })
      }
    },

    CallExpression: (node) => {
      const [name] = node.arguments
      if (ATTRIBUTE_METHODS.has(nameOf(node.callee)) && name !== undefined && isInertName(name)) {
        context.report({ messageId: "inert", node })
      }
    },

    JSXAttribute: (node) => {
      if (nameOf(node.name) === INERT) {
        context.report({ messageId: "inert", node })
      }
    },
  }),

  meta: {
    docs: {
      description: "Nothing sets inert on the page: it restyles every element of the page. aria-hidden hides what an overlay covers.",
    },
    messages: {
      inert:
        "Setting inert restyles every element of the page, 55 to 97 ms on / at 4 times CPU slowdown. Set aria-hidden on what an overlay covers and keep the focus inside it with React Aria's FocusScope.",
    },
    type: "problem",
  },
})

export default definePlugin({
  meta: { name: "performance" },
  rules: { "no-inert": noInert, "starting-end-value": startingEndValue, "transition-names-property": transitionNamesProperty },
})
