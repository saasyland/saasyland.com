import { type ESTree, defineRule } from "vite-plus/lint/plugins"

import { localNamesOf } from "./ast.ts"

const RELOADING_METHODS = new Set(["doMock", "doUnmock", "resetModules"])

const LOADING_METHODS = new Set(["importActual", "importMock"])

const HOISTED_METHODS = new Set(["mock", "unmock"])

const viMethodOf = ({ names, node }: { readonly names: ReadonlySet<string>; readonly node: ESTree.Node | null }): string => {
  if (node?.type !== "CallExpression" || node.callee.type !== "MemberExpression") {
    return ""
  }

  const { object, property } = node.callee

  return object.type === "Identifier" && names.has(object.name) && property.type === "Identifier" ? property.name : ""
}

export const staticTestImports = defineRule({
  create: (context) => {
    const names = localNamesOf({ body: context.sourceCode.ast.body, names: ["vi"], source: "vite-plus/test" })

    return {
      CallExpression: (node) => {
        const method = viMethodOf({ names, node })
        if (RELOADING_METHODS.has(method)) {
          context.report({ messageId: "reload", node: node.callee })
        }

        if (LOADING_METHODS.has(method)) {
          context.report({ messageId: "dynamicImport", node: node.callee })
        }
      },

      ImportExpression: (node) => {
        const { parent } = node

        const namesMockedModule =
          HOISTED_METHODS.has(viMethodOf({ names, node: parent })) && parent.type === "CallExpression" && parent.arguments.at(0) === node
        if (!namesMockedModule) {
          context.report({ messageId: "dynamicImport", node })
        }
      },
    }
  },

  meta: {
    docs: {
      description: "A test imports the modules it tests statically and never resets or loads them again.",
    },
    messages: {
      dynamicImport:
        "Import this module statically at the top of the test. A value a test sets comes from a hoisted vi.fn behind a getter in vi.mock, and a module that computes its value while it loads exports a function of its inputs: /docs/testing/writing-tests",
      reload:
        "Do not reset or mock modules again in the middle of a test. Mock the module once with vi.mock and set the value each test needs in beforeEach or in the test: /docs/testing/writing-tests",
    },
    type: "problem",
  },
})
