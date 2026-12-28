import { describe, expect, it } from "vite-plus/test"

import { preloadBlogContent } from "~/src/integrations/fumadocs/fumadocs.blog-content"

describe(preloadBlogContent, () => {
  it("refuses a post that no compiled blog file has", () => {
    expect(() => preloadBlogContent("missing.mdx")).toThrow("No compiled blog post at missing.mdx")
  })
})
