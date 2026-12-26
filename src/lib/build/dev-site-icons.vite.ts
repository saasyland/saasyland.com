import { spawn } from "node:child_process"
import { once } from "node:events"
import { existsSync } from "node:fs"
import { readFile } from "node:fs/promises"
import type { ServerResponse } from "node:http"
import { extname, join, resolve } from "node:path"
import type { Connect, Plugin } from "vite-plus"

import { CONTENT_TYPE } from "../../modules/_core/constants/api.ts"
import { APP_SLUG } from "../../presentation/branding/index.ts"
import { attemptAsync } from "../errors/result.ts"
import { packageManagerExecutable } from "../programs/executables.ts"

const DEV_SITE_ICONS = { DIRECTORY: ".source/site-icons", SCRIPT: "src/lib/build/write-site-icons.ts" } as const
const SITE_ICON_TYPES: Readonly<Record<string, string>> = {
  ".ico": CONTENT_TYPE.ICO,
  ".png": CONTENT_TYPE.PNG,
  ".svg": CONTENT_TYPE.SVG,
  ".webmanifest": CONTENT_TYPE.WEB_MANIFEST,
}
const DEV_ORIGIN = "http://localhost"

interface IconRequest {
  readonly contentType: string
  readonly file: string
  readonly icons: Promise<void>
  readonly next: Connect.NextFunction
  readonly response: ServerResponse
}

const writeIcons = async ({ directory, root }: { readonly directory: string; readonly root: string }): Promise<void> => {
  await once(spawn(packageManagerExecutable(), [DEV_SITE_ICONS.SCRIPT, directory], { cwd: root, stdio: "inherit" }), "close")
}

const sendIcon = async ({ contentType, file, icons, next, response }: IconRequest): Promise<void> => {
  await icons

  const icon = await attemptAsync(() => readFile(file))
  if (icon.ok) {
    response.setHeader("Content-Type", contentType)
    response.end(icon.value)

    return
  }

  if (existsSync(file)) {
    next(icon.error)

    return
  }

  next()
}

export const devSiteIcons = (): Plugin => ({
  apply: "serve",

  configureServer: ({ config: { root }, middlewares }) => {
    const directory = resolve(root, DEV_SITE_ICONS.DIRECTORY)
    const icons = writeIcons({ directory, root })

    middlewares.use((request, response, next) => {
      const { pathname } = new URL(String(request.url), DEV_ORIGIN)

      const contentType = SITE_ICON_TYPES[extname(pathname)]
      if (contentType) {
        void sendIcon({ contentType, file: join(directory, pathname), icons, next, response })

        return
      }

      next()
    })
  },

  name: `${APP_SLUG}:dev-site-icons`,
})
