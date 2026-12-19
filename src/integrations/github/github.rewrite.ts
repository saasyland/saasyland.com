import "@tanstack/react-start/server-only"

import type { DocumentRewrite } from "~/src/platform/worker/document-rewrites"

import { readStarCount } from "~/src/integrations/github/github.stars"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { STAR_COUNT_SLOT, STAR_COUNT_STAMP } from "~/src/data/repository-stars"

export const rewriteStarCount = (({ locale, page }: { readonly locale: SupportedLocale; readonly page: Response }): Response => {
  const loading = readStarCount().catch((error: unknown) => {
    console.error("[github] the star count could not be read", error)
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
}) satisfies DocumentRewrite
