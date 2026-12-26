import { createCsrfMiddleware, createMiddleware } from "@tanstack/react-start"
import { setResponseHeader } from "@tanstack/react-start/server"

import { SERVER_FUNCTION_HANDLER } from "~/src/integrations/cloudflare-workers/workers.constants"

import { CACHE_CONTROL, CACHE_CONTROL_HEADER } from "~/src/modules/_core/constants/api"

export const refuseOtherOrigins = createCsrfMiddleware({ filter: ({ handlerType }) => handlerType === SERVER_FUNCTION_HANDLER })

export const keepResponsesPrivate = createMiddleware().server(({ handlerType, next }) => {
  if (handlerType === SERVER_FUNCTION_HANDLER) {
    setResponseHeader(CACHE_CONTROL_HEADER, CACHE_CONTROL.PRIVATE)
  }

  return next()
})
