import { defineConfig } from "fumadocs-mdx/config"

export default defineConfig({
  mdxOptions: {
    rehypeCodeOptions: {
      colorReplacements: {
        "github-dark": { "#6a737d": "#78828c" },
        "github-light": { "#e36209": "#c55300" },
      },
      themes: { dark: "github-dark", light: "github-light" },
    },
  },
})
