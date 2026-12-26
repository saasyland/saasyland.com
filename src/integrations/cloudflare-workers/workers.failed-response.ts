import { LOCALE, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { isPagePath, localeOfPath } from "~/src/integrations/use-intl/i18n.paths"

import { CACHE_CONTROL, CACHE_CONTROL_HEADER, CONTENT_TYPE, HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"

import { logger } from "~/src/lib/errors/logger"
import { isDocumentRequest } from "~/src/lib/http/http"

import germanMessages from "~/messages/de-DE/errors.global.json"
import englishMessages from "~/messages/en-US/errors.global.json"
import spanishMessages from "~/messages/es-ES/errors.global.json"
import frenchMessages from "~/messages/fr-FR/errors.global.json"
import italianMessages from "~/messages/it-IT/errors.global.json"
import japaneseMessages from "~/messages/ja-JP/errors.global.json"
import polishMessages from "~/messages/pl-PL/errors.global.json"
import portugueseMessages from "~/messages/pt-BR/errors.global.json"
import ukrainianMessages from "~/messages/uk-UA/errors.global.json"

const MESSAGES: Record<SupportedLocale, typeof englishMessages> = {
  [LOCALE.DE_DE]: germanMessages,
  [LOCALE.EN_US]: englishMessages,
  [LOCALE.ES_ES]: spanishMessages,
  [LOCALE.FR_FR]: frenchMessages,
  [LOCALE.IT_IT]: italianMessages,
  [LOCALE.JA_JP]: japaneseMessages,
  [LOCALE.PL_PL]: polishMessages,
  [LOCALE.PT_BR]: portugueseMessages,
  [LOCALE.UK_UA]: ukrainianMessages,
}

export const failedResponse = ({ error, request }: { readonly error: Error; readonly request: Request }): Response => {
  const { pathname } = new URL(request.url)
  const status = HTTP_STATUS.INTERNAL_SERVER_ERROR
  logger.error({ details: { method: request.method, path: pathname }, error, event: LOG_EVENT.WORKER.FETCH })

  if (isDocumentRequest(request) && isPagePath(pathname)) {
    const locale = localeOfPath(pathname)
    const { description, retry, title } = MESSAGES[locale]

    const page = `<!doctype html>
<html lang="${locale}">
<meta name="viewport" content="width=device-width">
<meta name="color-scheme" content="light dark">
<title>${title}</title>
<style>
body { max-width: 32rem; margin: 20vh auto; padding: 0 1.5rem; font: 1.125rem/1.6 system-ui, sans-serif }
h1 { line-height: 1.2; text-wrap: balance }
</style>
<h1>${title}</h1>
<p>${description}</p>
<a href="">${retry}</a>`

    return new Response(page, {
      headers: { [CACHE_CONTROL_HEADER]: CACHE_CONTROL.NO_STORE, "Content-Type": withUtf8Charset(CONTENT_TYPE.HTML) },
      status,
    })
  }

  return Response.json({ error: ERROR_CODES.INTERNAL_ERROR }, { status })
}
