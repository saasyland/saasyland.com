import { once } from "node:events"
import { IncomingMessage, type RequestListener, createServer, get } from "node:http"
import { text } from "node:stream/consumers"
import { onTestFinished } from "vite-plus/test"
import * as zod from "zod"

const LOOPBACK = "127.0.0.1"

const addressSchema = zod.object({ port: zod.number() })
const responseSchema = zod.tuple([zod.instanceof(IncomingMessage)])

export interface LocalResponse {
  readonly body: string
  readonly status: number | undefined
  readonly type: string | undefined
}

export const getLocally = async ({ path, port }: { readonly path: string; readonly port: number }): Promise<LocalResponse> => {
  const [response] = responseSchema.parse(await once(get({ host: LOOPBACK, path, port }), "response"))

  return { body: await text(response), status: response.statusCode, type: response.headers["content-type"] }
}

export const listenLocally = async (listener: RequestListener): Promise<(path: string) => Promise<LocalResponse>> => {
  const server = createServer(listener)
  server.listen(0, LOOPBACK)
  await once(server, "listening")
  onTestFinished(() => {
    server.close()
  })
  const { port } = addressSchema.parse(server.address())

  return (path) => getLocally({ path, port })
}
