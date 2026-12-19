import { createCsrfMiddleware, createMiddleware, createStart } from "@tanstack/react-start"
import { setResponseHeader } from "@tanstack/react-start/server"

import { SERVER_FUNCTION_CACHE_CONTROL } from "~/src/modules/_core/constants/api"

const SERVER_FUNCTION_HANDLER = "serverFn"

const privateServerFunctionReplies = createMiddleware().server(({ handlerType, next }) => {
  if (handlerType === SERVER_FUNCTION_HANDLER) {
    setResponseHeader("Cache-Control", SERVER_FUNCTION_CACHE_CONTROL)
  }

  return next()
})

export const startInstance = createStart(() => ({
  requestMiddleware: [
    createCsrfMiddleware({ filter: ({ handlerType }) => handlerType === SERVER_FUNCTION_HANDLER }),
    privateServerFunctionReplies,
  ],
}))
