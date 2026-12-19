import { type ESTree, defineRule } from "vite-plus/lint/plugins"

import { EFFECT_IMPORTS } from "./exceptions.ts"

interface EffectSystem {
  readonly cleanup?: false
  readonly system: string
}

export const EFFECT_SYSTEMS: Readonly<Record<string, EffectSystem>> = {
  "src/hooks/use-countdown.ts": { system: "setTimeout" },
  "src/hooks/use-debounced-callback.ts": { system: "setTimeout" },
  "src/hooks/use-form-locale.ts": { cleanup: false, system: "TanStack Form's validation of the fields in the chosen locale" },
  "src/hooks/use-license-key.ts": { system: "setTimeout" },
  "src/hooks/use-mobile.ts": { system: "matchMedia" },
  "src/hooks/use-transient-flag.ts": { system: "setTimeout" },
  "src/hooks/use-value-typed-before-hydration.ts": { cleanup: false, system: "the input the server rendered, typed in before hydration" },
  "src/hooks/use-visitor-workspace.ts": { cleanup: false, system: "the signed-in marker on the document" },
  "src/hooks/use-workspace-preload.ts": { system: "the first interaction that preloads the workspace" },
}

const EFFECT_NAMES: ReadonlySet<string> = new Set(EFFECT_IMPORTS.importNames)

const FUNCTION_TYPES = new Set(["ArrowFunctionExpression", "FunctionDeclaration", "FunctionExpression"])

const isNode = (value: unknown): value is ESTree.Node => typeof value === "object" && value !== null && "type" in value

const childrenOf = (node: ESTree.Node): ESTree.Node[] =>
  Object.entries(node)
    .filter(([key]) => key !== "parent")
    .flatMap(([, value]: [string, unknown]) => [value].flat())
    .filter((value) => isNode(value))

const returnsValue = (node: ESTree.Node): boolean =>
  (node.type === "ReturnStatement" && node.argument !== null) ||
  childrenOf(node).some((child) => !FUNCTION_TYPES.has(child.type) && returnsValue(child))

const returnsCleanup = (callback: ESTree.Node | undefined): boolean => {
  if (callback?.type !== "ArrowFunctionExpression" && callback?.type !== "FunctionExpression") {
    return false
  }

  return callback.body?.type !== "BlockStatement" || returnsValue(callback.body)
}

const effectNames = (program: ESTree.Program): ReadonlySet<string> =>
  new Set(
    program.body
      .flatMap((statement) =>
        statement.type === "ImportDeclaration" && statement.source.value === EFFECT_IMPORTS.name ? statement.specifiers : [],
      )
      .filter(
        (specifier) =>
          specifier.type === "ImportSpecifier" && specifier.imported.type === "Identifier" && EFFECT_NAMES.has(specifier.imported.name),
      )
      .map(({ local }) => local.name),
  )

export const effectExternalSystem = defineRule({
  create: (context) => {
    const names = effectNames(context.sourceCode.ast)
    const listed = Object.entries(EFFECT_SYSTEMS).find(([file]) => context.filename.endsWith(file))

    return {
      CallExpression: (node) => {
        if (node.callee.type !== "Identifier" || !names.has(node.callee.name)) {
          return
        }

        if (!listed) {
          context.report({ messageId: "unlisted", node: node.callee })

          return
        }

        const [, { cleanup, system }] = listed
        if (cleanup !== false && !returnsCleanup(node.arguments.at(0))) {
          context.report({ data: { system }, messageId: "cleanup", node: node.callee })
        }
      },
    }
  },

  meta: {
    docs: {
      description:
        "An effect runs in a file that EFFECT_SYSTEMS lists with the external system it keeps in sync, and undoes what it sets up.",
    },
    messages: {
      cleanup:
        "Return a function that undoes what this effect sets up in {{system}}, or give the file's EFFECT_SYSTEMS entry cleanup: false when there is nothing to undo.",
      unlisted:
        "List this file in EFFECT_SYSTEMS in src/platform/lint/effect-systems.ts with the external system its effect keeps in sync, or replace the effect with an event handler, a value computed during render or a ref callback: react.dev/learn/you-might-not-need-an-effect",
    },
    type: "problem",
  },
})
