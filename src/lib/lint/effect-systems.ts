import { type ESTree, defineRule } from "vite-plus/lint/plugins"

import { childrenOf, isFunctionNode, isFunctionValue, localNamesOf } from "./ast.ts"

export const EFFECT_IMPORTS = {
  importNames: ["useEffect", "useInsertionEffect", "useLayoutEffect"],
  message: "Keep an effect in a src/hooks/use-*.ts hook named after the external system it keeps in sync, and call that hook here.",
  name: "react",
}

export const EFFECT_SYSTEMS: Readonly<
  Record<
    string,
    {
      readonly cleanup?: false
      readonly system: string
    }
  >
> = {
  "src/hooks/auth/use-email-confirmed.ts": { system: "the query cache, where the session changes" },
  "src/hooks/browser/use-countdown.ts": { system: "setTimeout" },
  "src/hooks/browser/use-deadline.ts": { system: "setTimeout" },
  "src/hooks/browser/use-debounced-callback.ts": { system: "setTimeout" },
  "src/hooks/browser/use-head-tags.ts": { cleanup: false, system: "the development server's style links" },
  "src/hooks/browser/use-history-move.ts": { system: "the browser's history" },
  "src/hooks/browser/use-is-scrolling-up.ts": { system: "the window's scroll position" },
  "src/hooks/browser/use-keyboard-shortcut.ts": { system: "the document's key presses" },
  "src/hooks/browser/use-stale-build-reload.ts": { system: "the timer that reloads a page from an older build" },
  "src/hooks/forms/use-value-typed-before-hydration.ts": {
    cleanup: false,
    system: "the input the server rendered, typed in before hydration",
  },
  "src/hooks/license/use-celebration.ts": { cleanup: false, system: "the confetti canvas" },
  "src/hooks/site/use-animated-count.ts": { system: "Motion's animation of the number" },
  "src/hooks/site/use-header-preload.ts": { system: "the first interaction that preloads the header's pages" },
  "src/hooks/site/use-landing-preview-draft.ts": { system: "messages from the page builder's window" },
  "src/hooks/site/use-workspace-preload.ts": { system: "the first interaction that preloads the workspace" },
}

const returnsValue = (node: ESTree.Node): boolean =>
  (node.type === "ReturnStatement" && Boolean(node.argument)) ||
  childrenOf(node).some((child) => !isFunctionNode(child) && returnsValue(child))

const returnsCleanup = (effect: ESTree.Node | undefined): boolean => {
  if (effect && isFunctionValue(effect)) {
    return effect.body?.type !== "BlockStatement" || returnsValue(effect.body)
  }

  return false
}

export const effectExternalSystem = defineRule({
  create: (context) => {
    const names = localNamesOf({ body: context.sourceCode.ast.body, names: EFFECT_IMPORTS.importNames, source: EFFECT_IMPORTS.name })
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

        const [effect] = node.arguments
        if (cleanup === false || returnsCleanup(effect)) {
          return
        }

        context.report({ data: { system }, messageId: "cleanup", node: node.callee })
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
        "List this file in EFFECT_SYSTEMS in src/lib/lint/effect-systems.ts with the external system its effect keeps in sync, or replace the effect with an event handler, a value computed during render or a ref callback: react.dev/learn/you-might-not-need-an-effect",
    },
    type: "problem",
  },
})
