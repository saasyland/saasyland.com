import { doc, docs } from "fumadocs-mdx/runtime/macro.browser"

export const docsPages = docs({ entries: import.meta.glob("./**/*.mdx", { base: "../../../content/docs" }) }).client()

export const blogPosts = doc({ entries: import.meta.glob("./*.mdx", { base: "../../../content/blog" }) }).client()
