import { createElement } from "react"

import { doc, docs } from "fumadocs-mdx/runtime/macro.browser"

interface TocItem {
  readonly depth: number
  readonly title: string
  readonly url: string
}

const compiled = (toc: readonly TocItem[]) => () =>
  Promise.resolve({
    default: () => createElement("p", null, "Compiled MDX body"),
    structuredData: { contents: [], headings: [] },
    toc,
  })

export const docsPages = docs({
  entries: {
    "getting-started.mdx": compiled([]),
    "guide.mdx": compiled([{ depth: 2, title: "Install", url: "#install" }]),
    "reference.mdx": compiled([]),
  },
}).client()

export const blogPosts = doc({ entries: { "post.mdx": compiled([]) } }).client()
