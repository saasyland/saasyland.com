import type { ReactElement } from "react"

import { Renderer } from "@takumi-rs/core"
import { fromJsx } from "@takumi-rs/helpers/jsx"
import { readFile } from "node:fs/promises"

import { loadFontFaces } from "~/src/integrations/takumi/takumi.fonts"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { SOCIAL_IMAGE } from "~/src/lib/seo"

import { LogoCard, MarkCard, PageCard, SiteCard } from "~/src/presentation/social-card"

const STYLESHEET = "src/presentation/styles/globals.css"

interface PageCardInput {
  readonly lang: SupportedLocale
  readonly section?: string | undefined
  readonly title: string
}

export const createSocialCardRenderer = async () => {
  const renderer = new Renderer()
  const [stylesheet, fonts] = await Promise.all([readFile(STYLESHEET, "utf8"), loadFontFaces()])

  const render = async (
    card: ReactElement,
    { height = SOCIAL_IMAGE.HEIGHT, lang, width = SOCIAL_IMAGE.WIDTH }: { height?: number; lang: SupportedLocale; width?: number },
  ): Promise<Buffer> => {
    const { css, node } = await fromJsx(card)

    return renderer.render(node, { css: [stylesheet, ...css], fonts, format: SOCIAL_IMAGE.FORMAT, height, lang, width })
  }

  return {
    logo: (size: number) => render(<LogoCard />, { height: size, lang: I18N.DEFAULT_LOCALE, width: size }),
    mark: (size: number) => render(<MarkCard />, { height: size, lang: I18N.DEFAULT_LOCALE, width: size }),
    page: ({ lang, section, title }: PageCardInput) => render(<PageCard section={section} title={title} />, { lang }),
    site: () => render(<SiteCard />, { lang: I18N.DEFAULT_LOCALE }),
  }
}
