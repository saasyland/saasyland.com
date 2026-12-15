import { createCsrfMiddleware, createMiddleware, createStart } from "@tanstack/react-start"

import { PERSONAL_CACHE_CONTROL } from "~/src/data/static-files"

const SERVER_FUNCTION_HANDLER = "serverFn"

const personalServerFunctions = createMiddleware({ type: "request" }).server(async ({ handlerType, next }) => {
  const result = await next()
  if (handlerType === SERVER_FUNCTION_HANDLER) {
    result.response.headers.set("Cache-Control", PERSONAL_CACHE_CONTROL)
  }
  return result
})

export const startInstance = createStart(() => ({
  requestMiddleware: [
    createCsrfMiddleware({ filter: ({ handlerType }) => handlerType === SERVER_FUNCTION_HANDLER }),
    personalServerFunctions,
  ],
}))
