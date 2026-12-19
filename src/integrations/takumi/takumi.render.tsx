import type { ReactElement } from "react"

import { type OutputFormat, Renderer } from "@takumi-rs/core"
import { fromJsx } from "@takumi-rs/helpers/jsx"
import { readFile } from "node:fs/promises"
import sharp from "sharp"

import { loadFontFaces } from "~/src/integrations/takumi/takumi.fonts"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { SITE_ICONS, SOCIAL_IMAGE } from "~/src/modules/_core/constants/seo"

import { icoFile } from "~/src/lib/site-icons"

import { LogoCard } from "~/src/presentation/social-cards/logo-card"
import { MarkCard } from "~/src/presentation/social-cards/mark-card"
import { PageCard } from "~/src/presentation/social-cards/page-card"
import { SiteCard } from "~/src/presentation/social-cards/site-card"

const STYLESHEET = "src/presentation/styles/globals.css"

const RGBA_PIXELS = { CHANNELS: 4, FORMAT: "raw" } as const

interface PageCardInput {
  readonly lang: SupportedLocale
  readonly section?: string | undefined
  readonly title: string
}

export const createSocialCardRenderer = async () => {
  const renderer = new Renderer()
  const [stylesheet, fonts] = await Promise.all([readFile(STYLESHEET, "utf8"), loadFontFaces()])

  const render = async ({
    card,
    format = SOCIAL_IMAGE.FORMAT,
    height = SOCIAL_IMAGE.HEIGHT,
    lang,
    width = SOCIAL_IMAGE.WIDTH,
  }: {
    readonly card: ReactElement
    readonly format?: OutputFormat
    readonly height?: number
    readonly lang: SupportedLocale
    readonly width?: number
  }): Promise<Buffer> => {
    const { css, node } = await fromJsx(card)

    return renderer.render(node, { css: [stylesheet, ...css], fonts, format, height, lang, width })
  }

  const mark = async (size: number): Promise<Buffer> => {
    const pixels = await render({ card: <MarkCard />, format: RGBA_PIXELS.FORMAT, height: size, lang: I18N.DEFAULT_LOCALE, width: size })

    return sharp(pixels, { raw: { channels: RGBA_PIXELS.CHANNELS, height: size, width: size } })
      .png()
      .toBuffer()
  }

  return {
    favicon: async () => icoFile(await Promise.all(SITE_ICONS.FAVICON.SIZES.map(async (size) => ({ png: await mark(size), size })))),
    logo: (size: number) => render({ card: <LogoCard />, height: size, lang: I18N.DEFAULT_LOCALE, width: size }),
    page: ({ lang, section, title }: PageCardInput) => render({ card: <PageCard section={section} title={title} />, lang }),
    site: () => render({ card: <SiteCard />, lang: I18N.DEFAULT_LOCALE }),
  }
}
