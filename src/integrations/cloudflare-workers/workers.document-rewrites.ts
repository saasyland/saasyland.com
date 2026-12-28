import { countPageView } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.page-views"
import { setDocumentHeaders } from "~/src/integrations/cloudflare-workers/workers.response-headers"
import type { Workers } from "~/src/integrations/cloudflare-workers/workers.types"
import { rewriteStarCount } from "~/src/integrations/github/github.rewrite"

import { rewriteTierPrices } from "~/src/modules/license/license.rewrite"
import { markSession } from "~/src/modules/session/session.server"

const DOCUMENT_REWRITES: readonly ((rendered: Workers["renderedPage"]) => Response)[] = [rewriteTierPrices, rewriteStarCount, markSession]

const PAGE_VIEW_TASKS: readonly ((rendered: Workers["renderedPage"]) => void)[] = [countPageView]

export const finishDocument = ({ locale, page, request }: Workers["renderedPage"]): Response => {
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
