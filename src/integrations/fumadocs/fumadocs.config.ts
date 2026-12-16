import type { HeadingHook } from "fumadocs-core/mdx-plugins/remark-heading"
import { remarkSteps } from "fumadocs-core/mdx-plugins/remark-steps"
import { defineConfig } from "fumadocs-mdx/config"
import type { Nodes, Root } from "mdast"
import { type Plugin, unified } from "unified"

const DOCS_PAGES = "/content/docs/"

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
      colorReplacements: {
        "github-dark": { "#6a737d": "#78828c" },
        "github-light": { "#e36209": "#c55300" },
      },
      themes: { dark: "github-dark", light: "github-light" },
    },

    remarkPlugins: (plugins) => [remarkDocsHeadings, ...plugins, remarkDocsSteps],
  },
})
