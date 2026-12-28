import { type ESTree, definePlugin, defineRule } from "vite-plus/lint/plugins"

import type { Lint } from "~/src/modules/_core/types/lint"

import { ancestorsOf, isFunctionNode, nameOf } from "./ast.ts"

const DEFERRED_CALLS = new Set([
  "addEventListener",
  "requestAnimationFrame",
  "setInterval",
  "setTimeout",
  "useCallback",
  "useEffect",
  "useLayoutEffect",
])

const DEFERRED_PROPERTIES = new Set(["mutationFn", "queryFn"])

const HANDLER_NAME = /^on[A-Z]/u

const LOCALE_FORMATTERS = new Set(["toLocaleDateString", "toLocaleString", "toLocaleTimeString"])

const isHandler = (name: string): boolean => HANDLER_NAME.test(name)

const isNested = (node: ESTree.Node): boolean => ancestorsOf(node).some((ancestor) => isFunctionNode(ancestor))

export const noClockOrLocaleInRender = defineRule({
  create: (context) => {
    const { sourceCode } = context

    const variablesOf = (fn: Lint["functionNode"]) => {
      if (fn.type === "FunctionDeclaration" && isNested(fn)) {
        return sourceCode.getDeclaredVariables(fn)
      }

      if (fn.parent.type === "VariableDeclarator" && fn.parent.init === fn && isNested(fn.parent)) {
        return sourceCode.getDeclaredVariables(fn.parent)
      }

      return []
    }

    const callsDuringRender = ({
      fn,
      seen,
    }: {
      readonly fn: Lint["functionNode"]
      readonly seen: ReadonlySet<Lint["functionNode"]>
    }): boolean =>
      variablesOf(fn).some(({ identifiers, references }) =>
        references.some(({ identifier }) => {
          const { parent } = identifier
          const isCall = parent.type === "CallExpression" && (parent.callee === identifier || !DEFERRED_CALLS.has(nameOf(parent.callee)))

          return !identifiers.includes(identifier) && isCall && runsDuringRender({ node: parent, seen: new Set([...seen, fn]) })
        }),
      )

    const isDeferred = ({ fn, seen }: { readonly fn: Lint["functionNode"]; readonly seen: ReadonlySet<Lint["functionNode"]> }): boolean => {
      const [variable] = variablesOf(fn)
      if (variable) {
        return seen.has(fn) || !callsDuringRender({ fn, seen })
      }

      const { parent } = fn
      if (parent.type === "CallExpression") {
        return new Set<ESTree.Node>(parent.arguments).has(fn) && DEFERRED_CALLS.has(nameOf(parent.callee))
      }

      if (parent.type === "JSXExpressionContainer") {
        return parent.parent.type === "JSXAttribute" && isHandler(nameOf(parent.parent.name))
      }

      if (parent.type === "Property") {
        const name = nameOf(parent.key)

        return isHandler(name) || DEFERRED_PROPERTIES.has(name)
      }

      if (parent.type === "VariableDeclarator") {
        return isHandler(nameOf(parent.id))
      }

      return false
    }

    const runsDuringRender = ({ node, seen }: { readonly node: ESTree.Node; readonly seen: ReadonlySet<Lint["functionNode"]> }): boolean =>
      ![node, ...ancestorsOf(node)].some((ancestor) => isFunctionNode(ancestor) && isDeferred({ fn: ancestor, seen }))

    const inRender = (node: ESTree.Node): boolean => runsDuringRender({ node, seen: new Set() })

    return {
      CallExpression: (node) => {
        if (node.callee.type === "MemberExpression" && LOCALE_FORMATTERS.has(nameOf(node.callee)) && inRender(node)) {
          context.report({ messageId: "locale", node })
        }
      },

      MemberExpression: (node) => {
        if (nameOf(node.object) === "Date" && nameOf(node) === "now" && inRender(node)) {
          context.report({ messageId: "clock", node })
        }
      },

      NewExpression: (node) => {
        if (nameOf(node.callee) === "Date" && node.arguments.length === 0 && inRender(node)) {
          context.report({ messageId: "clock", node })
        }
      },
    }
  },

  meta: {
    docs: {
      description: "Rendering must not read the clock or format in the runtime's locale, which differ between the server and the browser.",
    },
    messages: {
      clock:
        "Rendering reads the clock, which the server and the browser read at different moments. Use an instant both share, such as a query's dataUpdatedAt or a build-time value, or read the clock in an event handler, an effect or a query function.",
      locale:
        "toLocale*String formats in the runtime's locale and time zone, which differ between the server and the browser. Format with useFormat from ~/src/hooks/intl/use-format.",
    },
    type: "problem",
  },
})

export default definePlugin({
  meta: { name: "hydration" },
  rules: { "no-clock-or-locale-in-render": noClockOrLocaleInRender },
})
