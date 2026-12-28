import sharp from "sharp"
import { describe, expect, it } from "vite-plus/test"

import { createSocialCardRenderer } from "~/src/integrations/takumi/takumi.render"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { SEO } from "~/src/modules/_core/constants/seo"
import { SITE_ICONS } from "~/src/modules/_core/constants/site-icons"
import { WEB_MANIFEST } from "~/src/modules/_core/constants/web-manifest"

const PNG_SIGNATURE = Buffer.from("89504E470D0A1A0A", "hex")
const WIDTH_OFFSET = 16
const HEIGHT_OFFSET = 20
const ICO = { BITS_PER_PIXEL: 6, ENTRY_BYTES: 16, HEADER_BYTES: 6, IMAGE_BYTES: 8, IMAGE_OFFSET: 12 } as const
const RGBA = 4
const BITS_PER_CHANNEL = 8
const ALPHA = -1
const TRANSPARENT = 0
const OPAQUE = 255

const pixelAt = ({
  column,
  pixels,
  row,
  size,
}: {
  readonly column: number
  readonly pixels: Buffer
  readonly row: number
  readonly size: number
}): number[] => [...pixels.subarray((row * size + column) * RGBA, (row * size + column + 1) * RGBA)]

const expectSocialImage = (png: Buffer): void => {
  expect(png.subarray(0, PNG_SIGNATURE.length)).toStrictEqual(PNG_SIGNATURE)
  expect(png.readUInt32BE(WIDTH_OFFSET)).toBe(SEO.SOCIAL_IMAGE.WIDTH)
  expect(png.readUInt32BE(HEIGHT_OFFSET)).toBe(SEO.SOCIAL_IMAGE.HEIGHT)
}

describe(createSocialCardRenderer, () => {
  const renderer = createSocialCardRenderer()

  it("renders the site card as a PNG of the social image size", async () => {
    const render = await renderer

    expectSocialImage(await render.site())
  })

  it.each([
    { lang: I18N.SUPPORTED_LOCALE.EN_US, section: "Conventions", title: "Files and naming" },
    {
      lang: I18N.SUPPORTED_LOCALE.JA_JP,
      section: "ブログ",
      title: "2026 年の SaaS 向け AI コーディングエージェント：リポジトリが成果を決める理由",
    },
    { lang: I18N.SUPPORTED_LOCALE.UK_UA, title: "Документація" },
    {
      lang: I18N.SUPPORTED_LOCALE.DE_DE,
      section: "Blog",
      title: "Größenänderungen über Grenzen hinweg: Löschen, was du nicht brauchst, oder es gar nicht erst erzeugen",
    },
  ] as const)("renders a $lang page card", async (card) => {
    const render = await renderer

    expectSocialImage(await render.page(card))
  })

  it.each([SEO.ORGANIZATION_LOGO.SIZE, SITE_ICONS.APPLE_TOUCH.SIZE, ...WEB_MANIFEST.ICONS.map(({ SIZE }) => SIZE)])(
    "renders the logo on the background as a square PNG of %i pixels",
    async (size) => {
      const render = await renderer
      const png = await render.logo(size)

      expect(png.subarray(0, PNG_SIGNATURE.length)).toStrictEqual(PNG_SIGNATURE)
      expect([png.readUInt32BE(WIDTH_OFFSET), png.readUInt32BE(HEIGHT_OFFSET)]).toStrictEqual([size, size])
    },
  )

  it("packs the favicon from RGBA PNGs of the mark at each size, transparent around it and opaque on it in the logo's colour", async () => {
    const render = await renderer
    const favicon = await render.favicon()

    await Array.fromAsync(Object.values(SITE_ICONS.FAVICON.SIZE).entries(), async ([index, size]) => {
      const entry = favicon.subarray(ICO.HEADER_BYTES + index * ICO.ENTRY_BYTES)
      const offset = entry.readUInt32LE(ICO.IMAGE_OFFSET)
      const png = favicon.subarray(offset, offset + entry.readUInt32LE(ICO.IMAGE_BYTES))
      const logoPng = await render.logo(size)
      const [{ channels, isPalette }, mark, logo] = await Promise.all([
        sharp(png).metadata(),
        sharp(png).raw().toBuffer(),
        sharp(logoPng).ensureAlpha().raw().toBuffer(),
      ])
      const last = size - 1
      const centre = Math.floor(size / 2)
      const corners = [
        { column: 0, row: 0 },
        { column: last, row: 0 },
        { column: 0, row: last },
        { column: last, row: last },
      ]

      expect({ bitsPerPixel: entry.readUInt16LE(ICO.BITS_PER_PIXEL), channels, isPalette }).toStrictEqual({
        bitsPerPixel: RGBA * BITS_PER_CHANNEL,
        channels: RGBA,
        isPalette: false,
      })
      expect(corners.map((corner) => pixelAt({ ...corner, pixels: mark, size }).at(ALPHA))).toStrictEqual(corners.map(() => TRANSPARENT))
      expect(pixelAt({ column: centre, pixels: mark, row: centre, size })).toStrictEqual([
        ...pixelAt({ column: centre, pixels: logo, row: centre, size }).slice(0, ALPHA),
        OPAQUE,
      ])
    })
  })

  it("renders different titles into different images", async () => {
    const render = await renderer
    const [first, second] = await Promise.all([
      render.page({ lang: I18N.SUPPORTED_LOCALE.EN_US, title: "First" }),
      render.page({ lang: I18N.SUPPORTED_LOCALE.EN_US, title: "Second" }),
    ])

    expect(first.equals(second)).toBe(false)
  })
})
