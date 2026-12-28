import { WORKERS } from "~/src/integrations/cloudflare-workers/workers.constants"
import { workersZodSchemas } from "~/src/integrations/cloudflare-workers/workers.zod"

import { worker } from "~/cloudflare.config"

export const readWorker = (mode: string) => worker({ isPreview: false, mode })

export const databaseId = (mode: string): string => workersZodSchemas.resource.parse(readWorker(mode).env.DB.id)

export const databaseName = (mode: string): string => workersZodSchemas.resource.parse(readWorker(mode).env.DB.name)

export const bucketName = ({ binding, mode }: { readonly binding: "BUNDLES" | "MEDIA"; readonly mode: string }): string =>
  workersZodSchemas.resource.parse(readWorker(mode).env[binding].name)

export const secretNames = (mode: string): string[] =>
  Object.entries(readWorker(mode).env)
    .filter(([, { type }]) => type === WORKERS.BINDING_TYPE.SECRET)
    .map(([name]) => name)

export const textValues = (mode: string): Record<string, string> =>
  Object.fromEntries(
    Object.entries(readWorker(mode).env).flatMap(([name, binding]) =>
      binding.type === WORKERS.BINDING_TYPE.TEXT ? [[name, binding.value]] : [],
    ),
  )

export const resourceIds = (mode: string): { readonly binding: string; readonly resource: string }[] =>
  Object.entries(readWorker(mode).env).flatMap(([binding, value]) => {
    if (value.type === WORKERS.BINDING_TYPE.D1 || value.type === WORKERS.BINDING_TYPE.KV) {
      return [{ binding, resource: workersZodSchemas.resource.parse(value.id) }]
    }

    if (value.type === WORKERS.BINDING_TYPE.R2) {
      return [{ binding, resource: workersZodSchemas.resource.parse(value.name) }]
    }

    return []
  })
