import * as zod from "zod"

import { BINDING_TYPE } from "~/src/integrations/cloudflare-workers/workers.constants"

import { worker } from "~/cloudflare.config"

const resourceSchema = zod.string().nonempty()

export const readWorker = (mode: string) => worker({ isPreview: false, mode })

export const databaseId = (mode: string): string => resourceSchema.parse(readWorker(mode).env.DB.id)

export const databaseName = (mode: string): string => resourceSchema.parse(readWorker(mode).env.DB.name)

export const bucketName = ({ binding, mode }: { readonly binding: "BUNDLES" | "MEDIA"; readonly mode: string }): string =>
  resourceSchema.parse(readWorker(mode).env[binding].name)

export const secretNames = (mode: string): string[] =>
  Object.entries(readWorker(mode).env)
    .filter(([, { type }]) => type === BINDING_TYPE.SECRET)
    .map(([name]) => name)

export const textValues = (mode: string): Record<string, string> =>
  Object.fromEntries(
    Object.entries(readWorker(mode).env).flatMap(([name, binding]) => (binding.type === BINDING_TYPE.TEXT ? [[name, binding.value]] : [])),
  )

export const resourceIds = (mode: string): { readonly binding: string; readonly resource: string }[] =>
  Object.entries(readWorker(mode).env).flatMap(([binding, value]) => {
    if (value.type === BINDING_TYPE.D1 || value.type === BINDING_TYPE.KV) {
      return [{ binding, resource: resourceSchema.parse(value.id) }]
    }

    if (value.type === BINDING_TYPE.R2) {
      return [{ binding, resource: resourceSchema.parse(value.name) }]
    }

    return []
  })
