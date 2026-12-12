import { remarkSteps } from "fumadocs-core/mdx-plugins/remark-steps"
import { applyMdxPreset, defineCollections, defineConfig, defineDocs } from "fumadocs-mdx/config"

import { changelogEntries } from "./fumadocs.changelog"
import { blogSchema, docsSchema } from "./fumadocs.schema"

const MDX_OPTIONS = {
  rehypeCodeOptions: {
    colorReplacements: {
      "github-dark": { "#6a737d": "#78828c" },
      "github-light": { "#e36209": "#c55300" },
    },
    themes: { dark: "github-dark", light: "github-light" },
  },
}

export const docs = defineDocs({
  dir: "./content/docs",
  docs: { async: true, mdxOptions: applyMdxPreset({ ...MDX_OPTIONS, remarkPlugins: [remarkSteps] }), schema: docsSchema },
})

export const blog = defineCollections({
  async: true,
  dir: "./content/blog",
  schema: blogSchema,
  type: "doc",
})

export default defineConfig({
  mdxOptions: MDX_OPTIONS,
  plugins: [changelogEntries],
})
