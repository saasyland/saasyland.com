import { NONCE_ATTRIBUTE } from "~/src/integrations/cloudflare-workers/workers.constants"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"

export const withNonce = ({ nonce, page }: { readonly nonce: string; readonly page: Response }): Response => {
  const nonceElement = {
    element: (element: { setAttribute: (name: string, value: string) => unknown }): void => {
      element.setAttribute(NONCE_ATTRIBUTE, nonce)
    },
  }

  return new HTMLRewriter()
    .on(`script:not([type="${CONTENT_TYPE.LD_JSON}"])`, nonceElement)
    .on('link[rel="modulepreload"]', nonceElement)
    .on(`[${NONCE_ATTRIBUTE}]`, nonceElement)
    .on('meta[property="csp-nonce"]', {
      element: (meta) => {
        meta.setAttribute("content", nonce)
      },
    })
    .transform(page)
}
