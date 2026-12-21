import { execFileSync } from "node:child_process"
import { once } from "node:events"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { request as forward } from "node:http"
import { createServer } from "node:https"
import { tmpdir } from "node:os"
import { join } from "node:path"
import * as zod from "zod"

import { SYSTEM_EXECUTABLE, systemExecutable } from "~/src/platform/executables"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

const CERTIFICATE_DAYS = "1"
const CERTIFICATE_FILE = "certificate.pem"
const KEY_FILE = "key.pem"
const FORWARDED_PROTO_HEADER = "x-forwarded-proto"
const HTTPS_SCHEME = "https"
const ANY_FREE_PORT = 0

const listeningSchema = zod.object({ port: zod.number() })

const originFormSchema = zod.string().regex(/^\/(?!\/)/u)

export interface HttpsProxy {
  readonly close: () => Promise<void>
  readonly origin: string
}

const selfSignedCertificate = async (host: string): Promise<{ readonly cert: Buffer; readonly key: Buffer }> => {
  const directory = await mkdtemp(join(tmpdir(), "e2e-https-"))
  const cert = join(directory, CERTIFICATE_FILE)
  const key = join(directory, KEY_FILE)
  try {
    execFileSync(
      systemExecutable({ name: SYSTEM_EXECUTABLE.OPENSSL }),
      ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-subj", `/CN=${host}`, "-days", CERTIFICATE_DAYS, "-keyout", key, "-out", cert],
      { stdio: "pipe" },
    )

    return { cert: await readFile(cert), key: await readFile(key) }
  } finally {
    await rm(directory, { force: true, recursive: true })
  }
}

export const startHttpsProxy = async (upstream: string): Promise<HttpsProxy> => {
  const target = new URL(upstream)
  const server = createServer(await selfSignedCertificate(target.hostname), (incoming, outgoing) => {
    const path = originFormSchema.safeParse(incoming.url)
    if (!path.success) {
      outgoing.writeHead(HTTP_STATUS.BAD_REQUEST).end()

      return
    }

    const forwarded = forward(
      {
        headers: { ...incoming.headers, [FORWARDED_PROTO_HEADER]: HTTPS_SCHEME, host: target.host },
        hostname: target.hostname,
        method: incoming.method,
        path: path.data,
        port: target.port,
      },
      (answer) => {
        outgoing.writeHead(zod.number().parse(answer.statusCode), answer.headers)
        answer.pipe(outgoing)
      },
    )
    forwarded.on("error", (error) => {
      outgoing.destroy(error)
    })
    incoming.pipe(forwarded)
  })

  server.listen(ANY_FREE_PORT, target.hostname)
  await once(server, "listening")
  const { port } = listeningSchema.parse(server.address())

  return {
    close: async () => {
      server.closeAllConnections()
      server.close()
      await once(server, "close")
    },

    origin: `${HTTPS_SCHEME}://${target.hostname}:${String(port)}`,
  }
}
