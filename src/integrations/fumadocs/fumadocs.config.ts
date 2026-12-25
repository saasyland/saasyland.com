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

const DOCS_PAGES = "/content/docs/"
const READABLE_COMMENT = { color: "#78828c" }
const READABLE_MEMBER = { color: "#c55300" }
const DARK_TEXT = { color: "#e1e4e8" }
const LIGHT_TEXT = { color: "#24292e" }

const withSyntax = ({ syntax, theme }: { readonly syntax: Theme["style"]["syntax"]; readonly theme: Theme }): Theme => ({
  ...theme,
  style: { ...theme.style, syntax: { ...theme.style.syntax, ...syntax } },
})

const joinTokens: NonNullable<RehypeCodeOptions["transformers"]>[number] = {
  name: "saasyland:join-tokens",

  tokens: (lines) =>
    lines.map(([first, ...rest]) => {
      if (first) {
        let last = { ...first }
        const joined = [last]

        for (const token of rest) {
          if (isDeepStrictEqual(last.htmlStyle, token.htmlStyle)) {
            last.content += token.content
          } else {
            last = { ...token }
            joined.push(last)
          }
        }

        return joined
      }

      return []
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
    if (file.path.includes(DOCS_PAGES)) {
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
            comment: READABLE_COMMENT,
            "comment.doc": READABLE_COMMENT,
            "comment.documentation": READABLE_COMMENT,
            "punctuation.bracket": DARK_TEXT,
            "punctuation.delimiter": DARK_TEXT,
          },
          theme: githubDark,
        }),
        light: withSyntax({
          syntax: {
            "punctuation.bracket": LIGHT_TEXT,
            "punctuation.delimiter": LIGHT_TEXT,
            "punctuation.list_marker": READABLE_MEMBER,
            "variable.member": READABLE_MEMBER,
          },
          theme: githubLight,
        }),
      },
      transformers: [joinTokens],
    },

    remarkPlugins: (plugins) => [remarkDocsHeadings, ...plugins, remarkDocsSteps],
  },
})
