import { describe, expect, it } from "vite-plus/test"

import { createSocialCardRenderer } from "~/src/integrations/takumi/takumi.render"

import { ORGANIZATION_LOGO, SITE_ICONS, SOCIAL_IMAGE } from "~/src/lib/seo"

const PNG_SIGNATURE = Buffer.from("89504E470D0A1A0A", "hex")
const WIDTH_OFFSET = 16
const HEIGHT_OFFSET = 20

const expectSocialImage = (png: Buffer): void => {
  expect(png.subarray(0, PNG_SIGNATURE.length)).toStrictEqual(PNG_SIGNATURE)
  expect(png.readUInt32BE(WIDTH_OFFSET)).toBe(SOCIAL_IMAGE.WIDTH)
  expect(png.readUInt32BE(HEIGHT_OFFSET)).toBe(SOCIAL_IMAGE.HEIGHT)
}

describe("createSocialCardRenderer", () => {
  const renderer = createSocialCardRenderer()

  it("renders the site card as a PNG of the social image size", async () => {
    const render = await renderer

    expectSocialImage(await render.site())
  })

  it.each([
    { lang: "en-US", section: "Conventions", title: "Files and naming" },
    { lang: "ja-JP", section: "ブログ", title: "2026 年の SaaS 向け AI コーディングエージェント：リポジトリが成果を決める理由" },
    { lang: "uk-UA", section: undefined, title: "Документація" },
    {
      lang: "de-DE",
      section: "Blog",
      title: "Größenänderungen über Grenzen hinweg: Löschen, was du nicht brauchst, oder es gar nicht erst erzeugen",
    },
  ] as const)("renders a $lang page card", async (card) => {
    const render = await renderer

    expectSocialImage(await render.page(card))
  })

  it.each([ORGANIZATION_LOGO.SIZE, SITE_ICONS.APPLE_TOUCH.SIZE, ...SITE_ICONS.FAVICON.SIZES])(
    "renders the logo on the background and the bare mark as square PNGs of %i pixels",
    async (size) => {
      const render = await renderer
      const pngs = await Promise.all([render.logo(size), render.mark(size)])

      for (const png of pngs) {
        expect(png.subarray(0, PNG_SIGNATURE.length)).toStrictEqual(PNG_SIGNATURE)
        expect([png.readUInt32BE(WIDTH_OFFSET), png.readUInt32BE(HEIGHT_OFFSET)]).toStrictEqual([size, size])
      }
    },
  )

  it("renders different titles into different images", async () => {
    const render = await renderer
    const [first, second] = await Promise.all([
      render.page({ lang: "en-US", title: "First" }),
      render.page({ lang: "en-US", title: "Second" }),
    ])

    expect(first.equals(second)).toBe(false)
  })
})
