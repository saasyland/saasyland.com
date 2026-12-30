import type { createServerFn } from "@tanstack/react-start"
import { getRequest } from "@tanstack/react-start/server"
import { runWithStartContext } from "@tanstack/start-storage-context"

import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

type ServerFunction = ReturnType<ReturnType<typeof createServerFn>["handler"]>

const CLIENT_CALL_MESSAGE =
  "Server functions do not run in component tests. Mock the loader, query or mutation that calls this one and cover the server function in a node test."

const inRequest = <Result>(run: () => Result): Result =>
  runWithStartContext(
    {
      contextAfterGlobalMiddlewares: {},
      executedRequestMiddlewares: new Set(),

      getRouter: () => {
        throw new Error("This test exercises a server function, not route rendering")
      },

      handlerType: "serverFn",
      request: getRequest(),
      startOptions: {},
    },
    run,
  )

const compile = ({ handler, run }: { readonly handler: object; readonly run: object }): ServerFunction => {
  const compiled = testingZodSchemas.compiledHandler.parse(handler)
  const server = compiled(() => Promise.reject(new Error(CLIENT_CALL_MESSAGE)), run)
  if ("window" in globalThis) {
    return server
  }

  const client = compiled((options) => inRequest(() => server.__executeServer(options)), run)

  return Object.assign((options?: Parameters<ServerFunction>[0]) => inRequest(() => client(options)), client)
}

const withHandler = <TStep extends { readonly handler: object }>(step: TStep) => {
  const { handler } = step

  return Object.assign(step, { handler: (run: object) => compile({ handler, run }) })
}

export const withTestRpc = (builder: ReturnType<typeof createServerFn>) => {
  const { middleware } = builder

  return Object.assign(builder, {
    middleware: (...middlewares: Parameters<typeof middleware>) => {
      const step = middleware(...middlewares)
      const { validator } = step

      return Object.assign(withHandler(step), {
        validator: (...options: Parameters<typeof validator>) => withHandler(validator(...options)),
      })
    },
  })
}
