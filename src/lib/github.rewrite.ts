import "@tanstack/react-start/server-only"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { STAR_COUNT_SLOT, STAR_COUNT_STAMP } from "~/src/data/repository-stars"

import { readStarCount } from "~/src/lib/github-stars"
import { describeError, logError } from "~/src/lib/log"

export const rewriteStarCount = (page: Response, { locale }: { locale: SupportedLocale }): Response => {
  const loading = readStarCount().catch((error: unknown) => {
    logError({ error: describeError(error), message: "the GitHub star count could not be read" })
  })

  return new HTMLRewriter()
    .on("body", {
      element: async (body) => {
        const count = await loading

        if (typeof count === "number") {
          body.setAttribute(STAR_COUNT_STAMP, String(count))
        }
      },
    })
    .on(`[${STAR_COUNT_SLOT}]`, {
      element: async (slot) => {
        const count = await loading

        if (typeof count === "number") {
          slot.setInnerContent(new Intl.NumberFormat(locale).format(count))
        }
      },
    })
    .transform(page)
}
