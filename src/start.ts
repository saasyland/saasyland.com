import { createCsrfMiddleware, createStart } from "@tanstack/react-start"

const SERVER_FUNCTION_HANDLER = "serverFn"

export const startInstance = createStart(() => ({
  requestMiddleware: [createCsrfMiddleware({ filter: ({ handlerType }) => handlerType === SERVER_FUNCTION_HANDLER })],
}))
