import { Miniflare } from "miniflare"
import { join } from "node:path"
import process from "node:process"

import { readWorker } from "~/src/integrations/cloudflare-workers/workers.config"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { LOCAL_SERVER } from "~/src/modules/_core/constants/local-server"

const EMPTY_MODULE = "index.js"
const EMPTY_WORKER = "export default {}"

const STATE_DIRECTORIES = {
  [ENVIRONMENT.NAME.DEVELOPMENT]: LOCAL_SERVER.STATE.DEVELOPMENT,
  [ENVIRONMENT.NAME.TEST]: LOCAL_SERVER.STATE.TEST,
} as const

export const localPlatform = async ({
  mode,
  root = process.cwd(),
}: {
  readonly mode: keyof typeof STATE_DIRECTORIES
  readonly root?: string
}) => {
  const { compatibilityDate, env, name } = readWorker(mode)
  const { BUNDLES, CACHE, DB, MEDIA } = env

  const miniflare = new Miniflare({
    resourcePersistencePath: join(root, STATE_DIRECTORIES[mode], LOCAL_SERVER.STATE_VERSION),
    workers: [
      {
        config: {
          compatibilityDate,
          env: { BUNDLES, CACHE, DB, MEDIA },
          manifest: { mainModule: EMPTY_MODULE, modules: { [EMPTY_MODULE]: { contents: EMPTY_WORKER, type: "esm" } } },
          name,
        },
      },
    ],
  })

  return { [Symbol.asyncDispose]: () => miniflare.dispose(), env: await miniflare.getBindings<Cloudflare.Env>() }
}
