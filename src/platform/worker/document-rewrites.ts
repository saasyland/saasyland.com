import { waitUntil } from "cloudflare:workers"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { markSession } from "~/src/modules/session/session.rewrite"

export interface RenderedPage {
  readonly locale: SupportedLocale
  readonly page: Response
  readonly request: Request
}

export const DOCUMENT_REWRITES: readonly ((rendered: RenderedPage) => Promise<Response>)[] = [
  (rendered) => import("~/src/modules/license/license.rewrite").then(({ rewriteTierPrices }) => rewriteTierPrices(rendered)),
  (rendered) => import("~/src/integrations/github/github.rewrite").then(({ rewriteStarCount }) => rewriteStarCount(rendered)),
  (rendered) => Promise.resolve(markSession(rendered)),
  ({ locale, page, request }) => {
    waitUntil(import("~/src/lib/page-view-counter").then(({ countPageView }) => countPageView({ locale, request })))

    return Promise.resolve(page)
  },
]
