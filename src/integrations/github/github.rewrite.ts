import "@tanstack/react-start/server-only"

import type { Workers } from "~/src/integrations/cloudflare-workers/workers.types"
import { readStarCount } from "~/src/integrations/github/github.stars"
import { formatterFor } from "~/src/integrations/use-intl/i18n.format"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { STAR_COUNT } from "~/src/modules/_core/constants/star-count"

import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"

export const rewriteStarCount = ({ locale, page }: Workers["renderedPage"]): Response => {
  const loading = attemptAsync(readStarCount)

  return new HTMLRewriter()
    .on("body", {
      element: async (body) => {
        const count = await loading

        if (count.ok && typeof count.value === "number") {
          body.setAttribute(STAR_COUNT.STAMP, String(count.value))
        }

        if (count.ok) {
          return
        }

        logger.error({ error: count.error, event: LOG_EVENT.GITHUB.STAR_COUNT })
      },
    })
    .on(`[${STAR_COUNT.SLOT}]`, {
      element: async (slot) => {
        const count = await loading

        if (count.ok && typeof count.value === "number") {
          slot.setInnerContent(formatterFor(locale).number(count.value))
        }
      },
    })
    .transform(page)
}
