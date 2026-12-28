import { type ReactElement, createElement } from "react"

import { type OutputFormat, Renderer } from "@takumi-rs/core"
import { fromJsx } from "@takumi-rs/helpers/jsx"
import sharp from "sharp"

import { compileStylesheet } from "~/src/integrations/tailwindcss/tailwindcss.compile"
import { TAILWINDCSS } from "~/src/integrations/tailwindcss/tailwindcss.constants"
import { TAKUMI } from "~/src/integrations/takumi/takumi.constants"
import { SOCIAL_CARD_FONT_VARIABLES, loadFontFaces } from "~/src/integrations/takumi/takumi.fonts"
import { icoFile } from "~/src/integrations/takumi/takumi.site-icons"
import { cardStylesheet, classNamesOf } from "~/src/integrations/takumi/takumi.utils"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { SEO } from "~/src/modules/_core/constants/seo"
import { SITE_ICONS } from "~/src/modules/_core/constants/site-icons"

import { LogoCard } from "~/src/presentation/components/custom/social-cards/logo-card"
import { MarkCard } from "~/src/presentation/components/custom/social-cards/mark-card"
import { PageCard } from "~/src/presentation/components/custom/social-cards/page-card"
import { SiteCard } from "~/src/presentation/components/custom/social-cards/site-card"

export const createSocialCardRenderer = async () => {
  const renderer = new Renderer()
  const [stylesheet, fonts] = await Promise.all([compileStylesheet(TAILWINDCSS.STYLESHEET), loadFontFaces()])

  const render = async ({
    card,
    format = SEO.SOCIAL_IMAGE.FORMAT,
    height = SEO.SOCIAL_IMAGE.HEIGHT,
    lang,
    width = SEO.SOCIAL_IMAGE.WIDTH,
  }: {
    readonly card: ReactElement
    readonly format?: OutputFormat
    readonly height?: number
    readonly lang: I18n["locale"]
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
    const pixels = await render({
      card: createElement(MarkCard),
      format: TAKUMI.RGBA_PIXELS.FORMAT,
      height: size,
      lang: I18N.DEFAULT_LOCALE,
      width: size,
    })

    return sharp(pixels, { raw: { channels: TAKUMI.RGBA_PIXELS.CHANNELS, height: size, width: size } })
      .png()
      .toBuffer()
  }

  return {
    favicon: async () =>
      icoFile(await Promise.all(Object.values(SITE_ICONS.FAVICON.SIZE).map(async (size) => ({ png: await mark(size), size })))),

    logo: (size: number) => render({ card: createElement(LogoCard), height: size, lang: I18N.DEFAULT_LOCALE, width: size }),

    page: ({ lang, ...card }: { readonly lang: I18n["locale"]; readonly section?: string; readonly title: string }) =>
      render({ card: createElement(PageCard, card), lang }),

    site: () => render({ card: createElement(SiteCard), lang: I18N.DEFAULT_LOCALE }),
  }
}
