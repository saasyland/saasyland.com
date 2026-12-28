import { once } from "node:events"
import { type IncomingMessage, type RequestListener, createServer, get } from "node:http"
import { text } from "node:stream/consumers"
import { onTestFinished } from "vite-plus/test"

import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

const LOOPBACK = "127.0.0.1"

interface LocalResponse {
  readonly body: string
  readonly status: number | undefined
  readonly type: string | undefined
}

export const getLocally = async ({ path, port }: { readonly path: string; readonly port: number }): Promise<LocalResponse> => {
  const { promise, reject, resolve } = Promise.withResolvers<IncomingMessage>()
  get({ host: LOOPBACK, path, port }, resolve).once("error", reject)
  const response = await promise

  return { body: await text(response), status: response.statusCode, type: response.headers["content-type"] }
}

export const listenLocally = async (listener: RequestListener): Promise<(path: string) => Promise<LocalResponse>> => {
  const server = createServer(listener)
  server.listen(0, LOOPBACK)
  await once(server, "listening")
  onTestFinished(() => {
    server.close()
  })
  const { port } = testingZodSchemas.localHttpServerAddress.parse(server.address())

  return (path) => getLocally({ path, port })
}
