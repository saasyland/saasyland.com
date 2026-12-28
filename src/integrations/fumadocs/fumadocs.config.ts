import type { Theme } from "@pierre/highlights/core"
import githubDark from "@pierre/highlights/themes/github-dark"
import githubLight from "@pierre/highlights/themes/github-light"
import type { RehypeCodeOptions } from "fumadocs-core/mdx-plugins/rehype-code"
import type { HeadingHook } from "fumadocs-core/mdx-plugins/remark-heading"
import { remarkSteps } from "fumadocs-core/mdx-plugins/remark-steps"
import { defineConfig } from "fumadocs-mdx/config"
import type { Nodes, Root } from "mdast"
import { isDeepStrictEqual } from "node:util"
import { type Plugin, unified } from "unified"

import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"

const withSyntax = ({ syntax, theme }: { readonly syntax: Theme["style"]["syntax"]; readonly theme: Theme }): Theme => ({
  ...theme,
  style: { ...theme.style, syntax: { ...theme.style.syntax, ...syntax } },
})

const joinTokens: NonNullable<RehypeCodeOptions["transformers"]>[number] = {
  name: "join-tokens",

  tokens: (lines) =>
    lines.map((tokens) => {
      const [first, ...rest] = tokens.map((token) => ({ ...token }))
      const joined = first ? [first] : []
      let previous = first

      for (const token of rest) {
        if (previous && isDeepStrictEqual(previous.htmlStyle, token.htmlStyle)) {
          previous.content += token.content
        } else {
          joined.push(token)
          previous = token
        }
      }

      return joined
    }),
}

const stepHooks: HeadingHook<Nodes>[] = []
const groupSteps = remarkSteps.call(unified().data("headingHooks", stepHooks))
const docsHeadings = new WeakSet<Nodes>()

const collectHeadings = (node: Nodes): void => {
  if (node.type === "heading") {
    docsHeadings.add(node)

    return
  }

  if ("children" in node) {
    for (const child of node.children) {
      collectHeadings(child)
    }
  }
}

const remarkDocsHeadings: Plugin<[], Root> = function remarkDocsHeadings() {
  this.data("headingHooks", [
    ...(this.data("headingHooks") ?? []),
    (heading, ctx) => {
      if (docsHeadings.has(heading)) {
        for (const hook of stepHooks) {
          hook(heading, ctx)
        }
      }
    },
  ])

  return (tree, file) => {
    if (file.path.includes(FUMADOCS.DOCS.PAGES_PATH)) {
      collectHeadings(tree)
    }
  }
}

const remarkDocsSteps: Plugin<[], Root> = () => groupSteps

export default defineConfig({
  mdxOptions: {
    rehypeCodeOptions: {
      themes: {
        dark: withSyntax({
          syntax: {
            comment: FUMADOCS.READABLE_COMMENT,
            "comment.doc": FUMADOCS.READABLE_COMMENT,
            "comment.documentation": FUMADOCS.READABLE_COMMENT,
            "punctuation.bracket": FUMADOCS.DARK_TEXT,
            "punctuation.delimiter": FUMADOCS.DARK_TEXT,
          },
          theme: githubDark,
        }),
        light: withSyntax({
          syntax: {
            "punctuation.bracket": FUMADOCS.LIGHT_TEXT,
            "punctuation.delimiter": FUMADOCS.LIGHT_TEXT,
            "punctuation.list_marker": FUMADOCS.READABLE_MEMBER,
            "variable.member": FUMADOCS.READABLE_MEMBER,
          },
          theme: githubLight,
        }),
      },
      transformers: [joinTokens],
    },

    remarkPlugins: (plugins) => [remarkDocsHeadings, ...plugins, remarkDocsSteps],
  },
})
