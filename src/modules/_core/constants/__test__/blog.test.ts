import { existsSync, globSync, readFileSync } from "node:fs"
import sharp from "sharp"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { BLOG } from "~/src/modules/_core/constants/blog"

import { authorPhotoFiles } from "~/src/lib/blog/author-photo"
import { present } from "~/src/lib/testing/lib/present"

const COVER = /^image:\s*(?<path>\/\S+)$/mu

const COVERS = new Set(globSync("content/blog/*.mdx").map((post) => present(COVER.exec(readFileSync(post, "utf8"))?.groups?.["path"])))

describe("the covers of the blog", () => {
  it.each([...COVERS])("keeps the cover %s at the size its image element and structured data declare", async (path) => {
    const { height, width } = await sharp(`public${path}`).metadata()

    expect({ height, width }).toStrictEqual({ height: BLOG.COVER.HEIGHT, width: BLOG.COVER.WIDTH })
  })

  it.each(Object.values(BLOG.AUTHORS).flatMap(({ image }) => authorPhotoFiles(image)))(
    "serves the author photo $path from this site as a square $width pixels wide",
    async ({ path, width }) => {
      const photo = await sharp(`public${path}`).metadata()

      expect({ height: photo.height, width: photo.width }).toStrictEqual({ height: width, width })
    },
  )

  it.each(BLOG.FEATURED_POSTS)("features %s, a post that exists in every locale", (slug) => {
    expect(I18N.SUPPORTED_LOCALES.filter((locale) => !existsSync(`content/blog/${slug}.${locale}.mdx`))).toStrictEqual([])
  })
})
