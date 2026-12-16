import { waitUntil } from "cloudflare:workers"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { markSession } from "~/src/modules/session/session.rewrite"

export type DocumentRewrite = (document: Response, context: { locale: SupportedLocale; request: Request }) => Promise<Response> | Response

export const DOCUMENT_REWRITES: readonly DocumentRewrite[] = [
  (document, context) =>
    import("~/src/modules/license/license.rewrite").then(({ rewriteTierPrices }) => rewriteTierPrices(document, context)),
  (document, context) =>
    import("~/src/integrations/github/github.rewrite").then(({ rewriteStarCount }) => rewriteStarCount(document, context)),
  markSession,
  (document, context) => {
    const countPageView = async (): Promise<void> => {
      const { countPageView: count } = await import("~/src/lib/page-view-counter")
      count(context)
    }
    waitUntil(countPageView())

    return document
  },
]
