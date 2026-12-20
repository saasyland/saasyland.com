import type { AddressInfo } from "node:net"
import type { Plugin, ViteDevServer } from "vite-plus"

import { ROUTES } from "../routes.ts"

const MODULE_TAG = /<(?:script|link)\b[^>]*>/giu
const MODULE_KIND = /\btype="module"|\brel="modulepreload"/iu
const MODULE_URL = /\b(?:src|href)="(?<url>[^"]+)"/iu
const IPV6 = "IPv6"

export const moduleUrlsOf = (html: string): string[] =>
  [...html.matchAll(MODULE_TAG)].flatMap(([tag]) => {
    const url = MODULE_URL.exec(tag)?.groups?.["url"] ?? ""

    return MODULE_KIND.test(tag) && url.length > 0 ? [url] : []
  })

export const originOf = ({ address, family, port }: AddressInfo): string =>
  family === IPV6 ? `http://[${address}]:${String(port)}` : `http://${address}:${String(port)}`

const load = async (url: URL): Promise<string> => {
  const response = await fetch(url)

  if (!response.ok) {
    throw new Error(`${url.href} answered ${String(response.status)}`)
  }

  return response.text()
}

const prepare = async ({ origin, server }: { readonly origin: string; readonly server: ViteDevServer }): Promise<void> => {
  const started = performance.now()
  const html = await load(new URL(ROUTES.HOME, origin))
  await Promise.all(moduleUrlsOf(html).map((url) => load(new URL(url, origin))))
  const elapsed = Math.round(performance.now() - started)
  server.config.logger.info(`prepared ${ROUTES.HOME} in ${String(elapsed)} ms`, { timestamp: true })
}

export const devWarmup = (): Plugin => ({
  apply: "serve",

  configureServer(server) {
    server.httpServer?.once("listening", () => {
      const address = server.httpServer?.address()
      if (typeof address !== "object" || !address) {
        return
      }

      prepare({ origin: originOf(address), server }).catch((error: unknown) => {
        const reason = error instanceof Error ? error.message : JSON.stringify(error)
        server.config.logger.warn(`could not prepare ${ROUTES.HOME}: ${reason}`, { timestamp: true })
      })
    })
  },

  name: "saasyland:dev-warmup",
})
