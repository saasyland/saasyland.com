import type { AddressInfo } from "node:net"
import type { Plugin, ViteDevServer } from "vite-plus"

import { APP_SLUG } from "../../presentation/branding/index.ts"
import { ROUTES } from "../../routes.ts"
import { attemptAsync } from "../errors/result.ts"

const MODULE_TAG = /<(?:script|link)\b[^>]*>/giu
const MODULE_KIND = /\btype="module"|\brel="modulepreload"/iu
const MODULE_URL = /\b(?:src|href)="(?<url>[^"]+)"/iu
const IPV6 = "IPv6"

export const moduleUrlsOf = (html: string): string[] =>
  [...html.matchAll(MODULE_TAG)].flatMap(([tag]) => {
    const url = MODULE_URL.exec(tag)?.groups?.["url"] ?? ""

    return MODULE_KIND.test(tag) && url !== "" ? [url] : []
  })

export const originOf = ({ address, family, port }: AddressInfo): string =>
  family === IPV6 ? `http://[${address}]:${port}` : `http://${address}:${port}`

const load = async (url: URL): Promise<string> => {
  const response = await fetch(url)

  if (response.ok) {
    return response.text()
  }

  throw new Error(`${url.href} answered ${response.status}`)
}

const prepare = async ({ origin, server }: { readonly origin: string; readonly server: ViteDevServer }): Promise<void> => {
  const started = performance.now()
  const html = await load(new URL(ROUTES.HOME, origin))
  await Promise.all(moduleUrlsOf(html).map((url) => load(new URL(url, origin))))
  const elapsed = Math.round(performance.now() - started)
  server.config.logger.info(`prepared ${ROUTES.HOME} in ${elapsed} ms`, { timestamp: true })
}

const warmUp = async ({ origin, server }: { readonly origin: string; readonly server: ViteDevServer }): Promise<void> => {
  const prepared = await attemptAsync(() => prepare({ origin, server }))

  if (prepared.ok) {
    return
  }

  server.config.logger.warn(`could not prepare ${ROUTES.HOME}: ${prepared.error.message}`, { timestamp: true })
}

export const devWarmup = (): Plugin => ({
  apply: "serve",

  configureServer(server) {
    server.httpServer?.once("listening", () => {
      const address = server.httpServer?.address()
      if (typeof address === "object" && address) {
        void warmUp({ origin: originOf(address), server })
      }
    })
  },

  name: `${APP_SLUG}:dev-warmup`,
})
