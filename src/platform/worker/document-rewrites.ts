import { waitUntil } from "cloudflare:workers"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { markSession } from "~/src/modules/session/session.rewrite"

export interface RenderedPage {
  readonly locale: SupportedLocale
  readonly page: Response
  readonly request: Request
}

export type DocumentRewrite = (rendered: RenderedPage) => Promise<Response> | Response

export const DOCUMENT_REWRITES: readonly DocumentRewrite[] = [
  (rendered) => import("~/src/modules/license/license.rewrite").then(({ rewriteTierPrices }) => rewriteTierPrices(rendered)),
  (rendered) => import("~/src/integrations/github/github.rewrite").then(({ rewriteStarCount }) => rewriteStarCount(rendered)),
  markSession,
  ({ locale, page, request }) => {
    const countPageView = async (): Promise<void> => {
      const { countPageView: count } = await import("~/src/lib/page-view-counter")
      count({ locale, request })
    }
    waitUntil(countPageView())

    return page
  },
]
