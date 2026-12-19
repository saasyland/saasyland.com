import { createCsrfMiddleware, createMiddleware, createStart } from "@tanstack/react-start"
import { setResponseHeader } from "@tanstack/react-start/server"

import { CACHE_CONTROL, CACHE_CONTROL_HEADER } from "~/src/modules/_core/constants/api"

const SERVER_FUNCTION_HANDLER = "serverFn"

const privateServerFunctionReplies = createMiddleware().server(({ handlerType, next }) => {
  if (handlerType === SERVER_FUNCTION_HANDLER) {
    setResponseHeader(CACHE_CONTROL_HEADER, CACHE_CONTROL.PRIVATE)
  }

  return next()
})

export const startInstance = createStart(() => ({
  requestMiddleware: [
    createCsrfMiddleware({ filter: ({ handlerType }) => handlerType === SERVER_FUNCTION_HANDLER }),
    privateServerFunctionReplies,
  ],
}))
