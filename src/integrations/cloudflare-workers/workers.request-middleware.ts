import { createCsrfMiddleware, createMiddleware } from "@tanstack/react-start"
import { setResponseHeader } from "@tanstack/react-start/server"

import { WORKERS } from "~/src/integrations/cloudflare-workers/workers.constants"

import { HTTP } from "~/src/modules/_core/constants/http"

export const refuseOtherOrigins = createCsrfMiddleware({ filter: ({ handlerType }) => handlerType === WORKERS.SERVER_FUNCTION_HANDLER })

export const keepResponsesPrivate = createMiddleware().server(({ handlerType, next }) => {
  if (handlerType === WORKERS.SERVER_FUNCTION_HANDLER) {
    setResponseHeader(HTTP.HEADER.CACHE_CONTROL, HTTP.CACHE_CONTROL.PRIVATE)
  }

  return next()
})
