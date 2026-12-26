import { countPageView } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.page-views"
import { setDocumentHeaders } from "~/src/integrations/cloudflare-workers/workers.response-headers"
import { rewriteStarCount } from "~/src/integrations/github/github.rewrite"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { rewriteTierPrices } from "~/src/modules/license/license.rewrite"
import { markSession } from "~/src/modules/session/session.rewrite"

export interface RenderedPage {
  readonly locale: SupportedLocale
  readonly page: Response
  readonly request: Request
}

const DOCUMENT_REWRITES: readonly ((rendered: RenderedPage) => Response)[] = [rewriteTierPrices, rewriteStarCount, markSession]

const PAGE_VIEW_TASKS: readonly ((rendered: RenderedPage) => void)[] = [countPageView]

export const finishDocument = ({ locale, page, request }: RenderedPage): Response => {
  setDocumentHeaders({ headers: page.headers, locale })

  for (const task of PAGE_VIEW_TASKS) {
    task({ locale, page, request })
  }

  let document = page
  for (const rewrite of DOCUMENT_REWRITES) {
    document = rewrite({ locale, page: document, request })
  }

  return document
}
