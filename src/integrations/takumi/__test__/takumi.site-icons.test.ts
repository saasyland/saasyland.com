import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { icoFile } from "~/src/integrations/takumi/takumi.site-icons"

import {
  SITE_ICONS,
  SITE_ICON_LINKS,
  SOCIAL_IMAGE,
  SVG_ICON,
  THEME_COLOR_META,
  WEB_MANIFEST,
  WEB_MANIFEST_CONTENT,
} from "~/src/modules/_core/constants/seo"
import { THEME } from "~/src/modules/_core/constants/theme"

import { APP_LOGO_PATH, APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const ICO_ENTRY_BYTES = 16
const ICO_HEADER_BYTES = 6

const manifestIconSchema = zod.strictObject({ sizes: zod.string(), src: zod.string(), type: zod.string() })

const manifestSchema = zod.strictObject({
  background_color: zod.string(),
  display: zod.string(),
  icons: zod.array(manifestIconSchema),
  name: zod.string(),
  short_name: zod.string(),
  start_url: zod.string(),
  theme_color: zod.string(),
})

describe("the icons a page links", () => {
  it("names the favicon with its largest size, the scalable icon, the touch icon and the manifest", () => {
    expect(SITE_ICON_LINKS).toStrictEqual([
      { href: "/favicon.ico", rel: "icon", sizes: "48x48" },
      { href: "/icon.svg", rel: "icon", type: "image/svg+xml" },
      { href: "/apple-touch-icon.png", rel: "apple-touch-icon" },
      { href: WEB_MANIFEST.PATH, rel: "manifest" },
    ])
  })

  it("colours the browser's interface with the background of each colour scheme", () => {
    expect(THEME_COLOR_META).toStrictEqual([
      { content: THEME.COLORS.dark.background, media: "(prefers-color-scheme: dark)", name: "theme-color" },
      { content: THEME.COLORS.light.background, media: "(prefers-color-scheme: light)", name: "theme-color" },
    ])
  })
})

describe("SVG_ICON", () => {
  it("draws the logo in the foreground of each colour scheme", () => {
    expect(SVG_ICON).toContain(`<path d="${APP_LOGO_PATH}"/>`)
    expect(SVG_ICON).toContain(`path{fill:${THEME.COLORS.light.foreground}}`)
    expect(SVG_ICON).toContain(`@media (prefers-color-scheme:dark){path{fill:${THEME.COLORS.dark.foreground}}}`)
  })
})

describe("WEB_MANIFEST_CONTENT", () => {
  it("names the site, opens its home page in the browser and lists the square icons with their sizes", () => {
    expect(manifestSchema.parse(JSON.parse(WEB_MANIFEST_CONTENT))).toStrictEqual({
      background_color: THEME.COLORS.light.background,
      display: "browser",
      icons: [
        { sizes: "192x192", src: "/images/icon-192.png", type: SOCIAL_IMAGE.TYPE },
        { sizes: "512x512", src: "/images/logo.png", type: SOCIAL_IMAGE.TYPE },
      ],
      name: APP_NAME,
      short_name: APP_NAME,
      start_url: ROUTES.HOME,
      theme_color: THEME.COLORS.light.background,
    })
  })
})

describe("icoFile", () => {
  it("packs PNG images into one icon file whose directory points at each of them", () => {
    const images = SITE_ICONS.FAVICON.SIZES.map((size) => ({ png: Buffer.alloc(size, size), size }))
    const ico = icoFile([...images, { png: Buffer.from("large"), size: 256 }])
    const entry = (index: number): Buffer => ico.subarray(ICO_HEADER_BYTES + index * ICO_ENTRY_BYTES)

    expect([ico.readUInt16LE(0), ico.readUInt16LE(2), ico.readUInt16LE(4)]).toStrictEqual([0, 1, 4])
    expect(images.map((_, index) => [entry(index).readUInt8(0), entry(index).readUInt8(1), entry(index).readUInt16LE(6)])).toStrictEqual(
      images.map(({ size }) => [size, size, 32]),
    )
    expect([entry(3).readUInt8(0), entry(3).readUInt8(1)]).toStrictEqual([0, 0])

    for (const [index, { png }] of images.entries()) {
      const offset = entry(index).readUInt32LE(12)

      expect(entry(index).readUInt32LE(8)).toBe(png.byteLength)
      expect(ico.subarray(offset, offset + png.byteLength)).toStrictEqual(png)
    }

    expect(ico.subarray(entry(3).readUInt32LE(12)).toString()).toBe("large")
  })
})
