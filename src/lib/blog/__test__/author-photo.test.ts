import { describe, expect, it } from "vite-plus/test"

import { authorPhotoSrcSet } from "~/src/lib/blog/author-photo"

describe(authorPhotoSrcSet, () => {
  it("offers every copy of an author photo by its width, then the photo itself", () => {
    expect(authorPhotoSrcSet("/images/blog/authors/ada.webp")).toBe(
      "/images/blog/authors/ada-144.webp 144w, /images/blog/authors/ada-224.webp 224w, /images/blog/authors/ada.webp 288w",
    )
  })
})
