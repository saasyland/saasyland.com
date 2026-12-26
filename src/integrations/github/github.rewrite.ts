import "@tanstack/react-start/server-only"

import type { RenderedPage } from "~/src/integrations/cloudflare-workers/workers.document-rewrites"
import { readStarCount } from "~/src/integrations/github/github.stars"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"

import { STAR_COUNT_SLOT, STAR_COUNT_STAMP } from "~/src/data/repository-stars"

import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"

export const rewriteStarCount = ({ locale, page }: RenderedPage): Response => {
  const loading = attemptAsync(readStarCount)

  return new HTMLRewriter()
    .on("body", {
      element: async (body) => {
        const count = await loading

        if (count.ok && typeof count.value === "number") {
          body.setAttribute(STAR_COUNT_STAMP, String(count.value))
        }

        if (count.ok) {
          return
        }

        logger.error({ error: count.error, event: LOG_EVENT.GITHUB.STAR_COUNT })
      },
    })
    .on(`[${STAR_COUNT_SLOT}]`, {
      element: async (slot) => {
        const count = await loading

        if (count.ok && typeof count.value === "number") {
          slot.setInnerContent(new Intl.NumberFormat(locale).format(count.value))
        }
      },
    })
    .transform(page)
}
