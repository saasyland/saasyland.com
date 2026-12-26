import type { ReactElement } from "react"

import { type OutputFormat, Renderer } from "@takumi-rs/core"
import { fromJsx } from "@takumi-rs/helpers/jsx"
import sharp from "sharp"

import { compileStylesheet } from "~/src/integrations/tailwindcss/tailwindcss.compile"
import { TAILWIND_STYLESHEET } from "~/src/integrations/tailwindcss/tailwindcss.constants"
import { RGBA_PIXELS } from "~/src/integrations/takumi/takumi.constants"
import { SOCIAL_CARD_FONT_VARIABLES, loadFontFaces } from "~/src/integrations/takumi/takumi.fonts"
import { icoFile } from "~/src/integrations/takumi/takumi.site-icons"
import { cardStylesheet, classNamesOf } from "~/src/integrations/takumi/takumi.utils"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { SITE_ICONS, SOCIAL_IMAGE } from "~/src/modules/_core/constants/seo"

import { LogoCard } from "~/src/presentation/components/custom/social-cards/logo-card"
import { MarkCard } from "~/src/presentation/components/custom/social-cards/mark-card"
import { PageCard } from "~/src/presentation/components/custom/social-cards/page-card"
import { SiteCard } from "~/src/presentation/components/custom/social-cards/site-card"

interface PageCardInput {
  readonly lang: SupportedLocale
  readonly section?: string
  readonly title: string
}

export const createSocialCardRenderer = async () => {
  const renderer = new Renderer()
  const [stylesheet, fonts] = await Promise.all([compileStylesheet(TAILWIND_STYLESHEET), loadFontFaces()])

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
    const classNames = classNamesOf(node)

    return renderer.render(node, {
      css: [cardStylesheet({ classNames, css: stylesheet.build(classNames) }), SOCIAL_CARD_FONT_VARIABLES, ...css],
      fonts,
      format,
      height,
      lang,
      width,
    })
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
    page: ({ lang, ...card }: PageCardInput) => render({ card: <PageCard {...card} />, lang }),
    site: () => render({ card: <SiteCard />, lang: I18N.DEFAULT_LOCALE }),
  }
}
