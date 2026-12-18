import { Miniflare } from "miniflare"
import { join } from "node:path"
import process from "node:process"

import { BINDING_TYPE, readWorker } from "~/src/platform/cloudflare-config"
import { LOCAL_STATE, LOCAL_STATE_VERSION } from "~/src/platform/local-server"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

const EMPTY_MODULE = "index.js"
const EMPTY_WORKER = "export default {}"
const RESOURCE_TYPES = new Set<string>([BINDING_TYPE.D1, BINDING_TYPE.KV, BINDING_TYPE.R2])

const STATE_DIRECTORIES = {
  [ENVIRONMENT.DEVELOPMENT]: LOCAL_STATE.DEVELOPMENT,
  [ENVIRONMENT.TEST]: LOCAL_STATE.TEST,
} as const

export type LocalMode = keyof typeof STATE_DIRECTORIES

export interface LocalPlatform {
  readonly dispose: () => Promise<void>
  readonly env: Cloudflare.Env
}

export const localPlatform = async ({
  mode,
  root = process.cwd(),
}: {
  readonly mode: LocalMode
  readonly root?: string
}): Promise<LocalPlatform> => {
  const { compatibilityDate, env, name } = readWorker(mode)
  const miniflare = new Miniflare({
    resourcePersistencePath: join(root, STATE_DIRECTORIES[mode], LOCAL_STATE_VERSION),
    workers: [
      {
        config: {
          compatibilityDate,
          env: Object.fromEntries(Object.entries(env).filter(([, binding]) => RESOURCE_TYPES.has(binding.type))),
          manifest: { mainModule: EMPTY_MODULE, modules: { [EMPTY_MODULE]: { contents: EMPTY_WORKER, type: "esm" } } },
          name,
        },
      },
    ],
  })

  return { dispose: () => miniflare.dispose(), env: await miniflare.getBindings<Cloudflare.Env>() }
}
