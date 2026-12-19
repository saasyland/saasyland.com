import { spawn } from "node:child_process"
import { existsSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { extname, join, resolve } from "node:path"
import type { Plugin } from "vite-plus"

import { CONTENT_TYPE } from "../modules/_core/constants/api.ts"
import { packageManagerExecutable } from "./executables.ts"

const DEV_SITE_ICONS = { DIRECTORY: ".source/site-icons", SCRIPT: "src/platform/build/write-site-icons.ts" } as const
const SITE_ICON_TYPES: Readonly<Record<string, string>> = {
  ".ico": CONTENT_TYPE.ICO,
  ".png": CONTENT_TYPE.PNG,
  ".svg": CONTENT_TYPE.SVG,
  ".webmanifest": CONTENT_TYPE.WEB_MANIFEST,
}
const DEV_ORIGIN = "http://localhost"

export const devSiteIcons = (): Plugin => ({
  apply: "serve",

  configureServer: (server) => {
    const directory = resolve(server.config.root, DEV_SITE_ICONS.DIRECTORY)
    const { promise: written, resolve: markWritten } = Promise.withResolvers<void>()
    spawn(packageManagerExecutable(), [DEV_SITE_ICONS.SCRIPT, directory], { cwd: server.config.root, stdio: "inherit" }).on("close", () => {
      markWritten()
    })

    server.middlewares.use((request, response, next) => {
      const { pathname } = new URL(String(request.url), DEV_ORIGIN)
      const type = SITE_ICON_TYPES[extname(pathname)] ?? ""

      if (type.length === 0) {
        next()

        return
      }

      const serve = async (): Promise<void> => {
        try {
          await written
          const file = join(directory, pathname)

          if (!existsSync(file)) {
            next()

            return
          }

          response.setHeader("Content-Type", type)
          response.end(await readFile(file))
        } catch (error: unknown) {
          next(error)
        }
      }

      void serve()
    })
  },

  name: "saasyland:dev-site-icons",
})
